'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
const fromDay=n=>new Date(n*86400000).toISOString().slice(0,10);
const dateLabel=s=>s?new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'No expiry';
const shortDate=s=>new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const categories=[['Groceries','🛒'],['Fuel','⛽'],['Amazon','📦'],['Dining out','🍴'],['Rent / mortgage','🏠'],['Utilities','💡'],['Insurance','🛡️'],['Car expenses','🚗'],['Shopping','🛍️'],['Healthcare','✚'],['Subscriptions','▣'],['Travel','✈️'],['Miscellaneous','⋯']];
const formerGrocery=c=>typeof c==='string'&&['costco','indian groceries','indian grocery'].includes(c.trim().toLowerCase());
// One category-specific detail field. Existing records retain their original name.
const expenseDetails={
 'Groceries':{label:'Grocery store',custom:'Store name',placeholder:'e.g. Local Indian grocery',options:['Costco','Indian groceries','Kroger','Walmart','H-E-B','Aldi','Trader Joe’s','Whole Foods','Sam’s Club','Target','Patel Brothers'],history:true},
 'Fuel':{label:'Gas station',custom:'Station name',placeholder:'e.g. Local gas station',options:['Costco Gas','Sam’s Club Gas','Shell','Chevron','Exxon','Mobil','BP','7-Eleven','Kroger Fuel','Wawa','QT','Circle K'],history:true},
 'Amazon':{label:'Purchase type',custom:'Purchase description',placeholder:'e.g. Office supplies',options:['Household essentials','Electronics','Clothing & shoes','Health & personal care','Groceries & pantry','Home & kitchen','Baby & kids','Books & media','Office supplies','Prime membership','Digital purchases','Gifts']},
 'Dining out':{label:'Dining type / place',custom:'Restaurant or description',placeholder:'e.g. Cafe or restaurant name',options:['Restaurant','Coffee shop','Fast food','Takeout / delivery','Breakfast / brunch','Snacks'],history:true},
 'Rent / mortgage':{label:'Housing payment',custom:'Housing expense',placeholder:'e.g. Parking fee',options:['Rent','Mortgage','HOA dues','Property tax','Renter fees']},
 'Utilities':{label:'Utility / service',custom:'Utility or provider',placeholder:'e.g. Local internet provider',options:['Electricity','Wi-Fi / Internet','Water','Natural gas','Trash / sewer','Mobile phone','Cable / TV'],history:true},
 'Insurance':{label:'Policy type',custom:'Policy or provider',placeholder:'e.g. Vision insurance',options:['Auto insurance','Home insurance','Renters insurance','Health insurance','Life insurance','Dental insurance','Other coverage']},
 'Car expenses':{label:'Vehicle expense',custom:'Expense description',placeholder:'e.g. Tire replacement',options:['Car payment','Car wash','Maintenance','Repairs','Tires','Tolls','Parking','Registration']},
 'Shopping':{label:'Purchase type',custom:'Store or purchase description',placeholder:'e.g. Local clothing store',options:['Clothing & shoes','Electronics','Home goods','Personal care','Furniture','Gifts','Other retail']},
 'Healthcare':{label:'Medical expense',custom:'Medical expense description',placeholder:'e.g. Specialist visit',options:['Pharmacy','Doctor visit','Dental','Vision','Medical bill','Lab tests','Copay','Medical supplies']},
 'Subscriptions':{label:'Subscription type',custom:'Service name',placeholder:'e.g. Netflix or another service',options:['Streaming','Music','Cloud storage','Software','Gym','News & magazines','Membership'],history:true},
 'Travel':{label:'Travel expense',custom:'Travel expense description',placeholder:'e.g. Airport shuttle',options:['Flight','Hotel','Rental car','Rideshare','Transit','Parking','Activities','Travel insurance']},
 'Miscellaneous':{label:'Expense type',custom:'Expense description',placeholder:'e.g. Unexpected expense',options:['Gifts','Donations','Fees','Education','Home services','Personal expenses','Other']}
};
function detailSpec(category){return Object.hasOwn(expenseDetails,category)?expenseDetails[category]:null}
function detailChoices(category){
 const spec=detailSpec(category);
 if(!spec)return [];
 const previous=spec.history?state.tx.filter(t=>t.type==='expense'&&t.category===category).map(t=>t.name).filter(n=>typeof n==='string'&&n.trim()&&n!==category):[];
 return [...new Set([...spec.options,...previous])].slice(0,80);
}
function expenseDetailField(category,current=''){
 const spec=detailSpec(category),name=current===category?'':current;
 if(!spec)return '<label>Expense description (optional)<input name="name" maxlength="100" placeholder="Enter a description" value="'+esc(name)+'"></label>';
 const choices=detailChoices(category),matched=choices.includes(name),custom=!!name&&!matched;
 return '<label>'+esc(spec.label)+' (optional)<select id="expense-detail-select" name="detail"><option value="">Select '+esc(spec.label.toLowerCase())+'…</option>'+choices.map(v=>'<option value="'+esc('value:'+v)+'" '+(matched&&v===name?'selected':'')+'>'+esc(v)+'</option>').join('')+'<option value="custom" '+(custom?'selected':'')+'>Other / custom</option></select></label><label id="expense-detail-custom" '+(custom?'':'hidden')+'>'+esc(spec.custom)+'<input id="expense-detail-input" name="name" maxlength="100" placeholder="'+esc(spec.placeholder)+'" value="'+esc(custom?name:'')+'" '+(custom?'':'disabled')+'></label>';
}
function expenseName(category,values){
 const detail=String(values.detail||'');
 if(detail.startsWith('value:')&&detailChoices(category).includes(detail.slice(6)))return detail.slice(6).trim().slice(0,100)||category;
 if(detail==='custom'||!detailSpec(category))return String(values.name||'').trim().slice(0,100)||category;
 return category;
}

const icon=c=>categories.find(x=>x[0]===c)?.[1]||'⋯';
const legacyKey='payday-ledger-v1';
const vaultName='monthly-balance-vault-v2:'+location.pathname.replace(/index\.html$/,'').replace(/\/*$/,'/');
const passkeyStorage=vaultName+':passkey-v1';
let enrollment=null,enrollmentTimer=null,passkeyAuthActive=false;
const initial=()=>({tx:[],offers:[],anchor:'',custom:[]});
let state=initial(), unlocked=false, busy=false, lockRequested=false, vaultKey=null, vaultSalt=null, committed=null, storedRaw=null, pendingBackup=null, gateMode='', lastActivity=Date.now(), lockTimer, pendingHiddenAt=0;
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let tab='overview', period='month', offset=0, query='', typeFilter='all', catFilter='all', offerFilter='active', activityScope='all', toastTimer;
function notify(t){$('#toast').textContent=t;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2800)}
const clone=value=>JSON.parse(JSON.stringify(value));
function rawVault(){return localStorage.getItem(vaultName)}
function setBusy(value){busy=value;document.querySelectorAll('form button[type="submit"], form button:not([type]), #lock, #passkey-unlock, #passkey-create, #passkey-confirm').forEach(b=>b.disabled=value)}
function lockNow(){
  if(busy){lockRequested=true;clearEnrollment();$('main').hidden=true;$('nav').hidden=true;$('#header-actions').hidden=true;close();return}
  clearEnrollment();unlocked=false;vaultKey=null;vaultSalt=null;committed=null;storedRaw=null;state=initial();pendingBackup=null;query='';catFilter='all';typeFilter='all';activityScope='all';tab='overview';close();
  document.querySelectorAll('.view').forEach(el=>{el.replaceChildren();el.hidden=true});
  $('#modal-content').replaceChildren();$('#header-actions').hidden=true;$('main').hidden=true;$('nav').hidden=true;$('#toast').textContent='';$('#toast').classList.remove('visible');lockRequested=false;
  showGate();
}
function settleBusy(){setBusy(false);if(lockRequested)lockNow()}
async function writeEnvelope(next,key,salt,expected){
  const envelope=await MBVault.seal(next,key,salt);const raw=JSON.stringify(envelope);
  const commit=()=>{if(rawVault()!==expected)throw new Error('Ledger changed in another tab. Lock and reopen to reload it.');localStorage.setItem(vaultName,raw);if(rawVault()!==raw)throw new Error('Unable to verify the saved ledger.');return raw};
  // Web Locks serializes writes across tabs when available; the compare check also detects stale state.
  return navigator.locks?.request?await navigator.locks.request(vaultName,commit):commit();
}
async function save(){
  if(!unlocked||busy||!vaultKey)return false;
  setBusy(true);const next=clone(state);
  try{storedRaw=await writeEnvelope(next,vaultKey,vaultSalt,storedRaw);committed=next;return true}
  catch(e){state=clone(committed||initial());alert('Save failed. The last saved ledger is unchanged. '+(e?.message||'Check available device storage.'));if(unlocked)render();return false}
  finally{settleBusy()}
}
function catNames(){return [...categories.map(c=>c[0]),...state.custom]}
function range(){const today=localDate(),d=new Date();if(period==='biweekly'){const anchor=day(state.anchor||today),start=anchor+(Math.floor((day(today)-anchor)/14)+offset)*14;return [fromDay(start),fromDay(start+13)]} if(period==='month'){let a=new Date(d.getFullYear(),d.getMonth()+offset,1),b=new Date(d.getFullYear(),d.getMonth()+offset+1,0);return [localDate(a),localDate(b)]}return [String(d.getFullYear()+offset)+'-01-01',String(d.getFullYear()+offset)+'-12-31']}
function scoped(){let [a,b]=range();return state.tx.filter(t=>t.date>=a&&t.date<=b)}
const total=(tx,type)=>tx.filter(t=>t.type===type).reduce((s,t)=>s+t.cents,0);
function status(o){return o.used?'Used':o.expires&&o.expires<localDate()?'Expired':'Active'}
const activeOffers=()=>state.offers.filter(o=>status(o)==='Active');
const latest=tx=>[...tx].sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));
const entry=t=>'<button class="entry" data-edit-tx="'+esc(t.id)+'"><span class="category-icon">'+(t.type==='income'?'↙':icon(t.category))+'</span><span class="entry-body"><strong>'+esc(t.name||t.category||'Paycheck')+'</strong><small>'+esc(shortDate(t.date))+' · '+esc(t.type==='income'?'Income':t.category)+(t.payment?' · '+esc(t.payment):'')+'</small></span><span class="amount '+(t.type==='income'?'income':'')+'">'+(t.type==='income'?'+':'−')+money(t.cents)+'</span></button>';
function renderOverview(){const tx=scoped(),income=total(tx,'income'),spent=total(tx,'expense'),remaining=income-spent,[a,b]=range();const breakdown=catNames().map(c=>({c,total:tx.filter(t=>t.type==='expense'&&t.category===c).reduce((s,t)=>s+t.cents,0)})).sort((a,b)=>b.total-a.total);let fuel=tx.filter(t=>t.type==='expense'&&t.category==='Fuel');let gallons=fuel.reduce((s,t)=>s+(Number(t.gallons)||0),0),fuelTotal=total(fuel,'expense');const offerCount=activeOffers().length;
$('#overview').innerHTML= '<h1>Your money</h1><p class="muted sub-title">Income and expenses, in one place.</p>'+overviewPasskeyCard()+'<div class="periods" aria-label="Period">'+[['biweekly','Pay period'],['month','Month'],['year','Year']].map(([v,l])=>'<button data-period="'+v+'" class="'+(period===v?'active':'')+'">'+l+'</button>').join('')+'</div><div class="period-nav"><button data-offset="-1" aria-label="Previous period">‹</button><span>'+esc(shortDate(a))+' – '+esc(dateLabel(b))+(offset===0?' <span class="tiny muted">· Current</span>':'')+'</span><button data-offset="1" aria-label="Next period">›</button></div><div class="hero card"><div class="small subtle">Income remaining after logged expenses</div><div class="hero-number '+(remaining<0?'negative':'')+'">'+money(remaining)+'</div><div class="hero-row"><div><span class="small subtle">Income received</span><strong class="lime">'+money(income)+'</strong></div><div><span class="small subtle">Total spent</span><strong>'+money(spent)+'</strong></div></div></div><div class="two actions"><button class="btn" data-add="expense">＋ Expense</button><button class="btn secondary" data-add="income">＋ Paycheck</button></div>'+(!state.anchor?'<div class="note-panel">Set your actual payday date to align your 14-day periods.<br><button class="link-btn" data-anchor>Set payday date</button></div>':'')+'<div class="overview-grid"><div><div class="section-head"><h2>Spending by category</h2><span class="small muted">'+tx.filter(t=>t.type==='expense').length+' expenses</span></div><div class="card spend-list">'+breakdown.map(({c,total})=>'<button class="category" data-category="'+esc(c)+'"><span class="category-icon">'+icon(c)+'</span><span><span class="cat-name">'+esc(c)+'</span><progress class="category-progress" max="100" value="'+(spent?total/spent*100:0)+'" aria-label="Share of spending"></progress></span><span class="amount">'+money(total)+'</span></button>').join('')+'</div></div><div><div class="section-head"><h2>Fuel summary</h2><button class="link-btn" data-category="Fuel">Details</button></div><div class="card"><div class="two"><div><span class="small muted">Fuel spent</span><h2 class="mt-5">'+money(fuelTotal)+'</h2></div><div><span class="small muted">Gallons logged</span><h2 class="mt-5">'+gallons.toFixed(2)+'</h2></div></div><p class="small muted mt-12">'+fuel.length+' fuel transactions'+(gallons?' · '+money(Math.round(fuel.filter(t=>Number(t.gallons)>0).reduce((s,t)=>s+t.cents,0)/gallons))+'/gal for entries with gallons':'')+'</p></div><div class="section-head"><h2>Card offers</h2><button class="link-btn" data-tab="offers">View all</button></div><div class="card"><h2>'+offerCount+' active '+(offerCount===1?'offer':'offers')+'</h2><p class="small muted offer-preview">Keep cashback deals and spending reminders handy.</p><button class="btn secondary full" data-add-offer>＋ Add offer</button></div><div class="section-head"><h2>Recent activity</h2><button class="link-btn" data-tab="transactions">View all</button></div><div class="list">'+(tx.length?latest(tx).slice(0,5).map(entry).join(''):'<div class="card empty"><strong>No transactions yet</strong>Log your first expense or paycheck.</div>')+'</div></div></div>';
}
function merchantBreakdown(tx,category){
 const totals=new Map();
 for(const t of tx){if(t.type!=='expense'||t.category!==category)continue;const name=t.name?.trim()||'Unspecified',k=name.toLowerCase(),v=totals.get(k)||{name,cents:0};v.cents+=t.cents;totals.set(k,v)}
 if(!totals.size)return '';
 return '<div class="card mb-12 grocery-breakdown"><h2>'+esc(category==='Utilities'?'Utilities by bill':category==='Amazon'?'Amazon by purchase type':'Groceries by store')+'</h2>'+[...totals.values()].sort((a,b)=>b.cents-a.cents).map(v=>'<div class="store-row"><span>'+esc(v.name)+'</span><strong>'+money(v.cents)+'</strong></div>').join('')+'</div>'
}
function renderTransactions(){const shown=(activityScope==='period'?scoped():state.tx).filter(t=>(typeFilter==='all'||t.type===typeFilter)&&(catFilter==='all'||t.category===catFilter)&&(!query||[t.name,t.category,t.payment,t.memo,t.source].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase()))));$('#transactions').innerHTML='<div class="section-head"><h1>'+esc(catFilter==='all'?'Activity':catFilter)+'</h1><button class="btn" data-add="expense">＋ Expense</button></div><div class="switcher">'+[['all','All'],['expense','Expenses'],['income','Income']].map(([v,l])=>'<button data-type="'+v+'" class="'+(typeFilter===v?'active':'')+'">'+l+'</button>').join('')+'</div><div class="filter"><input id="activity-search" type="search" placeholder="Search records" aria-label="Search transactions" value="'+esc(query)+'"><select id="category-filter" aria-label="Filter category"><option value="all">All categories</option>'+catNames().map(c=>'<option '+(catFilter===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div><div class="card mb-12"><div class="two"><div><span class="small muted">Income</span><h2 class="income">'+money(total(shown,'income'))+'</h2></div><div><span class="small muted">Expenses</span><h2>'+money(total(shown,'expense'))+'</h2></div></div></div><div class="small muted mx-caption">'+shown.length+' records · '+(activityScope==='period'?'selected period':'all dates')+'</div>'+(activityScope==='period'?'<button class="link-btn mb-12" id="all-activity">Show all dates</button>':'')+(['Groceries','Utilities','Amazon'].includes(catFilter)?merchantBreakdown(shown,catFilter):'')+'<div class="list">'+(shown.length?latest(shown).map(entry).join(''):'<div class="card empty"><strong>No matching transactions</strong>Add a record or change your filters.</div>')+'</div>'}
function renderOffers(){let offers=state.offers.filter(o=>offerFilter==='all'||status(o).toLowerCase()===offerFilter).sort((a,b)=>(a.expires||'9999').localeCompare(b.expires||'9999'));$('#offers').innerHTML='<div class="section-head"><h1>Card offers</h1><button class="btn" data-add-offer>＋ Add</button></div><p class="muted small mb-14">Save the deals you want to remember before shopping.</p><div class="switcher mb-14">'+[['active','Active'],['used','Used'],['expired','Expired'],['all','All']].map(([v,l])=>'<button data-offer-filter="'+v+'" class="'+(offerFilter===v?'active':'')+'">'+l+'</button>').join('')+'</div>'+(offers.length?offers.map(o=>'<article class="card offer"><div class="offer-top"><span class="small muted">'+esc(o.bank)+(o.card?' · '+esc(o.card):'')+'</span><span class="badge '+status(o).toLowerCase()+'">'+status(o)+'</span></div><h2>'+esc(o.merchant)+'</h2><p><strong>'+esc(o.deal)+'</strong></p><p class="small muted">Expires: '+esc(dateLabel(o.expires))+'</p>'+(o.memo?'<p class="small memo">'+esc(o.memo)+'</p>':'')+'<div class="offer-actions"><button class="btn secondary" data-toggle-offer="'+esc(o.id)+'">'+(o.used?'Mark unused':'Mark used')+'</button><button class="btn outline" data-edit-offer="'+esc(o.id)+'">Edit</button></div></article>').join(''):'<div class="card empty"><strong>No '+(offerFilter==='all'?'saved':offerFilter)+' offers</strong>Save a Citi, Chase, Kroger, Costco or other deal when you find one.</div>')+'<div class="note-panel">Offers are entered by you; availability and terms are not checked automatically. Never enter full card numbers.</div>'}
function renderMore(){$('#more').innerHTML='<h1 class="mb-16">Settings & backup</h1><div class="card settings-card"><span class="vault-badge">🔒 Encrypted on this device</span><h2>Privacy & security</h2><p class="muted">Your records are encrypted before they are saved. Set up Face ID for everyday unlock; keep your recovery passphrase for backups. The app locks after 5 minutes of inactivity and when you leave it. Never enter card or account numbers.</p><button class="btn secondary" id="lock-now">Lock now</button>'+passkeySettings()+'</div><div class="card settings-card"><h2>Pay schedule</h2><p class="muted">Choose a known payday to align your biweekly reporting periods. Your paychecks are added when actually received.</p><p><strong>'+esc(state.anchor?dateLabel(state.anchor):'Not set')+'</strong></p><button class="btn secondary" data-anchor>Set payday date</button></div><div class="card settings-card"><h2>Categories</h2><p class="muted">Add a custom category or use Miscellaneous with a memo.</p><form id="custom-form"><label>Category name<input name="category" required maxlength="40" placeholder="e.g. Childcare"></label><button class="btn secondary">Add category</button></form>'+(state.custom.length?'<p class="small muted">'+esc(state.custom.join(' · '))+'</p>':'')+'</div><div class="card settings-card"><h2>Back up & restore</h2><p class="muted">A backup contains all of your records, encrypted with your current passphrase. Save it in your own Files app or iCloud Drive. Your backup needs that passphrase to be restored.</p><div class="stack-btn"><button class="btn" id="share-backup">Save backup to Files / iCloud</button><button class="btn secondary" id="export-json">Download encrypted backup</button><button class="btn outline" id="import-btn">Restore backup</button><button class="btn outline" id="export-csv">Export unencrypted CSV</button><input type="file" id="import-file" accept=".json,application/json,.mbvault" hidden></div><div class="backup-hint">On iPhone, choose <strong>Save to Files</strong> and then <strong>On My iPhone</strong> or <strong>iCloud Drive</strong>. If file sharing is not available, download the backup instead. There is no automatic iCloud syncing.</div><p class="small muted">Browser data can be cleared or lost. Back up regularly and test that you can restore your file. A lost passphrase cannot be recovered by this app.</p></div><div class="card settings-card"><h2>Install on iPhone</h2><p class="muted">Open the site in Safari, tap Share, choose Add to Home Screen, enable Open as Web App if offered, then tap Add.</p><p class="small muted">If the home-screen app opens with a separate empty ledger, restore your encrypted backup there.</p></div>'}
function render(){if(!unlocked)return;renderOverview();renderTransactions();renderOffers();renderMore();document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!==tab);document.querySelectorAll('nav [data-tab]').forEach(e=>e.classList.toggle('active',e.dataset.tab===tab))}
function go(t){tab=t;render();window.scrollTo({top:0,behavior:'instant'})}
const modal=$('#modal');function show(title,body){$('#modal-title').textContent=title;$('#modal-content').innerHTML=body;if(!modal.open)modal.showModal()}
function close(){if(modal.open)modal.close()}
const opt=(values,current)=>values.map(v=>'<option '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('');
function txForm(type,id,contextCategory){let t=id?state.tx.find(t=>t.id===id):null;type=t?.type||type;let expense=type==='expense';let cat=expense?(t?.category||(catNames().includes(contextCategory)?contextCategory:'Groceries')):'Income';show(t?'Edit '+(expense?'expense':'income'):'Add '+(expense?'expense':'income'),'<form id="tx-form" data-id="'+esc(id||'')+'" data-type="'+type+'"><div class="two"><label>Amount ($)<input name="amount" type="number" step=".01" min=".01" max="99999999" required placeholder="0.00" value="'+(t?t.cents/100:'')+'"></label><label>Date<input name="date" type="date" required value="'+esc(t?.date||localDate())+'"></label></div>'+(expense?'<label>Category<select name="category" id="expense-category">'+opt(catNames(),cat)+'</select></label><div id="expense-detail-fields" class="detail-fields">'+expenseDetailField(cat,t?.name||'')+'</div><label>Payment / card (optional)<input name="payment" maxlength="80" placeholder="e.g. Chase Freedom, Citi" value="'+esc(t?.payment||'')+'"></label><div id="fuel-fields" class="fuel-fields" '+(cat==='Fuel'?'':'hidden')+'><div class="two"><label>Gallons (optional)<input name="gallons" type="number" min=".001" max="9999" step=".001" placeholder="0.000" value="'+esc(t?.gallons||'')+'"></label><label>Odometer (optional)<input name="odometer" type="number" min="0" max="9999999" step="1" placeholder="Miles" value="'+esc(t?.odometer??'')+'"></label></div></div>':'<label>Income source<input name="name" maxlength="100" required placeholder="e.g. Biweekly paycheck" value="'+esc(t?.name||'Paycheck')+'"></label>')+'<label>Memo (optional)<textarea name="memo" maxlength="1000" placeholder="Add a note…">'+esc(t?.memo||'')+'</textarea></label><div class="form-actions">'+(t?'<button type="button" class="btn danger" data-delete-tx="'+esc(t.id)+'">Delete</button>':'')+'<button class="btn" type="submit">Save '+(expense?'expense':'income')+'</button></div></form>'); }
function offerForm(id){const o=id?state.offers.find(o=>o.id===id):null;show(o?'Edit offer':'Add card offer','<form id="offer-form" data-id="'+esc(id||'')+'"><label>Bank<input name="bank" list="banks" maxlength="80" required placeholder="Citi, Chase…" value="'+esc(o?.bank||'')+'"><datalist id="banks"><option>Citi</option><option>Chase</option><option>American Express</option><option>Capital One</option><option>Bank of America</option><option>Discover</option></datalist></label><label>Card nickname (optional)<input name="card" maxlength="80" placeholder="e.g. Freedom Flex" value="'+esc(o?.card||'')+'"></label><label>Merchant<input name="merchant" required maxlength="100" placeholder="Kroger, Costco…" value="'+esc(o?.merchant||'')+'"></label><label>Offer / cashback<input name="deal" required maxlength="200" placeholder="e.g. 10% back, up to $15" value="'+esc(o?.deal||'')+'"></label><label>Expiration date (optional)<input name="expires" type="date" value="'+esc(o?.expires||'')+'"></label><label>Memo / terms<textarea name="memo" maxlength="1500" placeholder="Minimum spend, activation, exclusions…">'+esc(o?.memo||'')+'</textarea></label><div class="form-actions">'+(o?'<button type="button" class="btn danger" data-delete-offer="'+esc(o.id)+'">Delete</button>':'')+'<button class="btn" type="submit">Save offer</button></div></form>')}
function anchorForm(){show('Set payday date','<form id="anchor-form"><p class="muted">Enter a date you received your biweekly paycheck. Each reporting period starts on a payday and lasts 14 days.</p><label>Known payday<input type="date" name="anchor" required value="'+esc(state.anchor||localDate())+'"></label><button class="btn">Save pay schedule</button></form>')}
function addChoice(){show('Add to your ledger','<div class="stack-btn"><button class="btn" data-add="expense">＋ Expense</button><button class="btn secondary" data-add="income">＋ Paycheck / income</button><button class="btn outline" data-add-offer>＋ Credit-card offer</button></div>')}
function download(name,body,mime){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:mime}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function csvCell(s){s=String(s??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCsv(){const rows=[['Date','Type','Category','Merchant or source','Amount USD','Payment card','Gallons','Odometer miles','Memo'],...latest(state.tx).map(t=>[t.date,t.type,t.category,t.name,(t.cents/100).toFixed(2),t.payment,t.gallons,t.odometer,t.memo])];download('monthly-balance-transactions-'+localDate()+'.csv',rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(day(v))&&fromDay(day(v))===v}
function cleanBackup(raw){if(!raw||!Array.isArray(raw.tx)||!Array.isArray(raw.offers)||raw.tx.length>50000||raw.offers.length>50000)throw Error('Invalid backup');const custom=Array.isArray(raw.custom)?raw.custom.filter(c=>typeof c==='string'&&c.length>0&&c.length<=40&&!formerGrocery(c)&&!categories.some(x=>x[0].toLowerCase()===c.toLowerCase())):[];let tx=raw.tx.map(t=>{if(!t||!validDate(t.date)||!['income','expense'].includes(t.type)||!Number.isSafeInteger(t.cents)||t.cents<=0||typeof t.name!=='string')throw Error('Invalid transaction');const category=t.type==='income'?'Income':formerGrocery(t.category)?'Groceries':[...categories.map(x=>x[0]),...custom].includes(t.category)?t.category:'Miscellaneous';return {id:typeof t.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(t.id)?t.id:uid(),type:t.type,date:t.date,cents:t.cents,category,name:(t.name.trim()||(formerGrocery(t.category)?t.category:category)).slice(0,100),payment:String(t.payment||'').slice(0,80),memo:String(t.memo||'').slice(0,1000),gallons:Number.isFinite(Number(t.gallons))&&Number(t.gallons)>0&&Number(t.gallons)<=9999?Number(t.gallons):null,odometer:t.odometer!==null&&t.odometer!==undefined&&Number.isFinite(Number(t.odometer))&&Number(t.odometer)>=0&&Number(t.odometer)<=9999999?Number(t.odometer):null}}),offers=raw.offers.map(o=>{if(!o||!o.bank||!o.merchant||!o.deal||(o.expires&&!validDate(o.expires)))throw Error('Invalid offer');return {id:typeof o.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(o.id)?o.id:uid(),bank:String(o.bank).slice(0,80),card:String(o.card||'').slice(0,80),merchant:String(o.merchant).slice(0,100),deal:String(o.deal).slice(0,200),expires:o.expires||'',memo:String(o.memo||'').slice(0,1500),used:!!o.used}});for(const records of [tx,offers]){const seen=new Set();for(const r of records){if(seen.has(r.id))r.id=uid();seen.add(r.id)}}return{tx,offers,anchor:validDate(raw.anchor)?raw.anchor:'',custom:[...new Set(custom)]}}
document.addEventListener('click',async e=>{if(!unlocked||busy)return;const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.tab){if(d.tab==='transactions'){activityScope='all';catFilter='all';typeFilter='all';query=''}go(d.tab);return}if(d.period){period=d.period;offset=0;renderOverview();return}if(d.offset){offset+=Number(d.offset);renderOverview();return}if('add'in d){txForm(d.add,null,tab==='transactions'&&typeFilter!=='income'&&catFilter!=='all'?catFilter:null);return}if('editTx'in d){txForm(null,d.editTx);return}if('category'in d){catFilter=d.category;typeFilter='expense';query='';activityScope='period';go('transactions');return}if('type'in d){typeFilter=d.type;catFilter='all';renderTransactions();return}if('offerFilter'in d){offerFilter=d.offerFilter;renderOffers();return}if('anchor'in d){anchorForm();return}if('addOffer'in d){offerForm();return}if('editOffer'in d){offerForm(d.editOffer);return}if('toggleOffer'in d){let o=state.offers.find(o=>o.id===d.toggleOffer);if(o){o.used=!o.used;if(await save()){render();notify(o.used?'Offer marked used':'Offer marked unused')}}return}if('deleteTx'in d&&confirm('Delete this transaction?')){state.tx=state.tx.filter(t=>t.id!==d.deleteTx);if(await save()){close();render();notify('Transaction deleted')};return}if('deleteOffer'in d&&confirm('Delete this offer?')){state.offers=state.offers.filter(o=>o.id!==d.deleteOffer);if(await save()){close();render();notify('Offer deleted')};return}
if(b.id==='quick-add')addChoice();if(b.id==='settings')go('more');if(b.id==='lock'||b.id==='lock-now')lockNow();if(b.id==='modal-close')close();if(b.id==='export-json')downloadBackup();if(b.id==='share-backup')shareBackup();if(b.id==='export-csv'&&confirm('CSV files are NOT encrypted and contain your financial records. Save only in a trusted private location. Continue?'))exportCsv();if(b.id==='import-btn')$('#import-file').click();if(b.id==='all-activity'){activityScope='all';renderTransactions()}

});
document.addEventListener('submit',async e=>{const f=e.target;if(!['tx-form','offer-form','anchor-form','custom-form'].includes(f.id))return;e.preventDefault();if(!unlocked||busy)return;let v=Object.fromEntries(new FormData(f));if(f.id==='tx-form'){if(!validDate(v.date))return alert('Enter a valid date.');const cents=Math.round(Number(v.amount)*100);if(!Number.isSafeInteger(cents)||cents<=0)return alert('Enter a positive amount.');let type=f.dataset.type,id=f.dataset.id||uid(),category=type==='income'?'Income':v.category;if(type==='expense'&&!catNames().includes(category))return alert('Select a valid category.');const newT={id,type,cents,date:v.date,category,name:type==='income'?(String(v.name||'').trim()||'Paycheck'):expenseName(category,v),payment:type==='expense'?v.payment.trim():'',memo:v.memo.trim(),gallons:category==='Fuel'&&v.gallons?Number(v.gallons):null,odometer:category==='Fuel'&&v.odometer!==''?Number(v.odometer):null};const i=state.tx.findIndex(t=>t.id===id);if(i<0)state.tx.push(newT);else state.tx[i]=newT;if(type==='income'&&!state.anchor&&newT.name.toLowerCase().includes('paycheck'))state.anchor=v.date;if(await save()){close();render();notify('Saved '+(type==='income'?'income':'expense'))}return}
if(f.id==='offer-form'){if(v.expires&&!validDate(v.expires))return alert('Enter a valid expiration date.');if(!v.bank.trim()||!v.merchant.trim()||!v.deal.trim())return alert('Enter the bank, merchant and offer.');let id=f.dataset.id||uid(),i=state.offers.findIndex(o=>o.id===id),o={id,bank:v.bank.trim(),card:v.card.trim(),merchant:v.merchant.trim(),deal:v.deal.trim(),expires:v.expires,memo:v.memo.trim(),used:i>=0?state.offers[i].used:false};if(i<0)state.offers.push(o);else state.offers[i]=o;if(await save()){offerFilter='all';close();render();notify('Offer saved')}return}
if(f.id==='anchor-form'){if(!validDate(v.anchor))return alert('Enter a valid payday date.');state.anchor=v.anchor;offset=0;if(await save()){close();render();notify('Pay schedule saved')}return}
if(f.id==='custom-form'){let c=v.category.trim();if(formerGrocery(c))return notify('Use Groceries and enter the store name.');if(!c||catNames().some(x=>x.toLowerCase()===c.toLowerCase()))return notify('Category already exists or is empty');state.custom.push(c);if(await save()){render();notify('Category added')}}
});
document.addEventListener('change',async e=>{
  if(e.target.id==='expense-category'){
    const category=e.target.value;
    $('#fuel-fields').hidden=category!=='Fuel';
    // Never carry a detail or hidden fuel values into a different category.
    $('#expense-detail-fields').innerHTML=expenseDetailField(category);
    if(category!=='Fuel'){document.querySelector('#fuel-fields [name="gallons"]').value='';document.querySelector('#fuel-fields [name="odometer"]').value=''}
  }
  if(e.target.id==='expense-detail-select'){
    const custom=e.target.value==='custom',label=$('#expense-detail-custom'),input=$('#expense-detail-input');
    label.hidden=!custom;input.disabled=!custom;
    if(!custom)input.value='';
  }
  if(e.target.id==='category-filter'&&unlocked){catFilter=e.target.value;renderTransactions()}
  if(['import-file','gate-import-file'].includes(e.target.id)&&e.target.files?.[0]){
    const file=e.target.files[0];e.target.value='';await readBackup(file);
  }
});
document.addEventListener('input',e=>{if(unlocked&&!busy&&e.target.id==='activity-search'){query=e.target.value;const pos=e.target.selectionStart;renderTransactions();const input=$('#activity-search');input.focus();try{input.setSelectionRange(pos,pos)}catch{}}});

// Private vault lifecycle. Nothing in the ledger is rendered until a valid key
// has authenticated the encrypted payload (AES-GCM tag verification).
function passField(label,name,auto){
 return '<label>'+label+'<div class="gate-input-row"><input name="'+name+'" type="password" autocomplete="'+auto+'" maxlength="512" required placeholder="Enter passphrase"><button type="button" class="show-pass" data-show-pass="'+name+'">Show</button></div></label>';
}
function showGate(error=''){
 $('#gate').hidden=false;$('main').hidden=true;$('nav').hidden=true;$('#header-actions').hidden=true;
 if(!MBVault.available()||!window.isSecureContext||window.top!==window.self){$('#gate').innerHTML='<div class="gate-card"><h1>Secure connection required</h1><p>Open this app directly over HTTPS in a modern browser. Embedded frames and unsecured pages are not supported.</p></div>';return}
 let raw,legacy;
 try{raw=rawVault();legacy=localStorage.getItem(legacyKey)}catch{$('#gate').innerHTML='<div class="gate-card"><h1>Storage unavailable</h1><p>Enable browser storage and reopen the app. No financial records can be saved without it.</p></div>';return}
 if(raw){
   gateMode='unlock';
   const faceEnabled=MBPasskey.available()&&!!getStoredPasskey(raw);
   $('#gate').innerHTML='<div class="gate-card"><div class="gate-mark" aria-hidden="true">'+(faceEnabled?faceIcon:'🔒')+'</div><h1>Welcome back</h1><p class="muted">Unlock your Monthly Balance ledger.</p>'+(faceEnabled?passkeyGate():'')+'<p id="gate-error" class="gate-error" role="alert">'+esc(error)+'</p><form id="unlock-form" '+(faceEnabled?'hidden':'')+'>'+passField('Recovery passphrase','pass','current-password')+'<button class="btn full" type="submit">Unlock ledger</button></form><p class="gate-note">'+(faceEnabled?'Keep your recovery passphrase for restoring encrypted backups.':'Unlock once with your recovery passphrase. You can then enable Face ID directly on the Overview screen.')+'</p></div>';
 }else{
   gateMode='setup';
   $('#gate').innerHTML='<div class="gate-card"><div class="gate-mark" aria-hidden="true">🔒</div><h1>Create your private ledger</h1><p class="muted">Set up your private ledger once. Your recovery passphrase protects your encrypted records and backups.</p>'+(legacy?'<p class="backup-hint">Existing records were found. Creating your vault will encrypt those records and remove the previous unencrypted local copy after the encrypted version is saved.</p>':'')+'<form id="setup-form">'+passField('Create recovery passphrase','pass','new-password')+passField('Confirm recovery passphrase','confirm','new-password')+'<p class="tiny muted">Use at least 14 characters and preferably four or more random words. Save this recovery passphrase securely. You can enable Face ID for everyday unlock right after setup; you still need this passphrase to restore backups.</p><p id="gate-error" class="gate-error" role="alert">'+esc(error)+'</p><button class="btn full" type="submit">Create ledger</button></form><hr class="gate-divider"><div class="gate-secondary"><button class="btn outline full" id="gate-import-btn">Restore encrypted backup</button><input type="file" id="gate-import-file" accept=".json,.mbvault,application/json" hidden></div></div>';
 }
}
function gateError(text){const e=$('#gate-error');if(e)e.textContent=text;else notify(text)}
function openLedger(records,key,salt,raw){
 state=records;committed=clone(records);vaultKey=key;vaultSalt=salt;storedRaw=raw;unlocked=true;pendingBackup=null;$('#gate').replaceChildren();$('#gate').hidden=true;$('main').hidden=false;$('nav').hidden=false;$('#header-actions').hidden=false;tab='overview';lastActivity=Date.now();render();window.scrollTo(0,0);
}
function isStrongPass(pass){return typeof pass==='string'&&pass.length>=14&&pass.length<=512&&!/^\s+$/.test(pass)}
document.addEventListener('submit',async e=>{
 const f=e.target;if(!['unlock-form','setup-form','restore-encrypted-form'].includes(f.id))return;
 e.preventDefault();if(busy)return;
 const pass=f.elements.pass.value;const confirmation=f.elements.confirm?.value;
 f.elements.pass.value='';if(f.elements.confirm)f.elements.confirm.value='';
 if(f.id==='restore-encrypted-form'){
   if(!pendingBackup)return;
   const input=pendingBackup,restoreCurrent=unlocked;
   setBusy(true);
   try{
     const opened=await MBVault.open(input,pass);
     const records=cleanBackup(opened.value);
     if(restoreCurrent){
       if(!unlocked)throw Error('Ledger was locked');
       if(!confirm('Replace all current records with this backup? This cannot be undone without another backup.'))return;
       const next=await writeEnvelope(records,vaultKey,vaultSalt,storedRaw);
       storedRaw=next;state=records;committed=clone(records);pendingBackup=null;close();render();notify('Encrypted backup restored');
     }else{
       if(rawVault())throw Error('A ledger already exists');
       if(localStorage.getItem(legacyKey)&&!confirm('Replace the older local records with this encrypted backup?'))return;
       const next=await writeEnvelope(records,opened.key,opened.salt,null);
       // The old local copy is removed only after the new ciphertext has been saved.
       try{localStorage.removeItem(legacyKey)}catch{alert('Old unencrypted records could not be removed. Clear the old storage only after verifying your backup.')}
       try{localStorage.removeItem(passkeyStorage)}catch{}close();openLedger(records,opened.key,opened.salt,next);notify('Encrypted backup restored');
     }
   }catch{const el=$('#restore-error');if(el)el.textContent='Unable to restore. Check the backup passphrase, file validity, and available storage.'}
   finally{settleBusy()}
   return;
 }
 setBusy(true);
 try{
   if(f.id==='unlock-form'){
     const raw=rawVault();if(!raw)throw Error('Ledger not found');
     const opened=await MBVault.open(JSON.parse(raw),pass);
     if(rawVault()!==raw)throw Error('Ledger changed in another window');
     const records=cleanBackup(opened.value);const migrated=await migrateGroceries(opened.value,records,opened.key,opened.salt,raw);openLedger(records,opened.key,opened.salt,migrated);
   }else{
     if(!isStrongPass(pass)){gateError('Choose a passphrase with at least 14 characters.');return}
     if(pass!==confirmation){gateError('The passphrases do not match.');return}
     if(rawVault())throw Error('A ledger already exists. Reload and unlock it.');
     let records=initial();const legacy=localStorage.getItem(legacyKey);if(legacy)records=cleanBackup(JSON.parse(legacy));
     const {key,salt}=await MBVault.createKey(pass);
     const raw=await writeEnvelope(records,key,salt,null);
     try{if(legacy)localStorage.removeItem(legacyKey)}catch{alert('Existing data was encrypted, but the old unencrypted copy could not be removed. Back up the new vault before clearing old storage.')}
     try{localStorage.removeItem(passkeyStorage)}catch{}openLedger(records,key,salt,raw);notify('Encrypted ledger created');
     // This is the successful creation session, so offer direct, optional enrollment
     // without asking for the passphrase a second time. The encrypted vault is
     // already committed; passkey enrollment can safely be skipped or fail.
     if(MBPasskey.available()&&!document.hidden&&!lockRequested){
       let material=null;
       try{
         material=await MBVault.deriveEnrollmentMaterial(JSON.parse(raw),pass);
         if(!unlocked||lockRequested||document.hidden||rawVault()!==raw)throw Error('Setup was interrupted');
         enrollment={raw:material,env:passkeyEnv(raw),expected:raw,registration:null};material=null;armEnrollmentTimeout();enrollStep();
       }catch{notify('Ledger created. You can set up Face ID later in More.')}
       finally{material?.fill(0)}
     }
   }
 }catch(e){gateError(f.id==='unlock-form'?'Unable to unlock. Check your passphrase or restore a valid backup on a fresh device.':'Unable to create the encrypted ledger. Check device storage and reload if necessary.')}
 finally{settleBusy()}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||busy)return;
 if(b.dataset.showPass){const input=b.closest('label').querySelector('input');input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Show':'Hide'}
 if(b.id==='toggle-recovery'){
    const recovery=$('#unlock-form');
    recovery.hidden=!recovery.hidden;b.setAttribute('aria-expanded',String(!recovery.hidden));
    b.textContent=recovery.hidden?'Use recovery passphrase instead':'Hide recovery passphrase';
 }
 if(b.id==='gate-import-btn')$('#gate-import-file').click();
 if(b.id==='modal-close'){pendingBackup=null;close()}
});
modal.addEventListener('close',()=>{if(!modal.open){clearEnrollment();if(!busy)pendingBackup=null;$('#modal-content').replaceChildren()}});
function backupName(){return 'monthly-balance-encrypted-'+localDate()+'.json'}
function currentBackup(){
 if(!unlocked||busy||!storedRaw)return null;
 try{if(rawVault()!==storedRaw){notify('Ledger changed in another tab. Reopen to continue.');lockNow();return null}MBVault.validate(JSON.parse(storedRaw));return storedRaw}catch{notify('No valid saved backup available.');return null}
}
function downloadBackup(){const data=currentBackup();if(data){download(backupName(),data,'application/json');notify('Encrypted backup download started')}}
async function shareBackup(){
 const data=currentBackup();if(!data)return;
 const file=new File([data],backupName(),{type:'application/json'});
 try{if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Monthly Balance encrypted backup'});notify('Backup shared with the selected destination')}else{download(backupName(),data,'application/json');notify('Download started. Choose the Files location in Safari settings.')}}
 catch(e){if(e?.name!=='AbortError'){download(backupName(),data,'application/json');notify('Sharing unavailable. Encrypted backup download started.')}}
}
async function readBackup(file){
 if(busy||file.size>12*1024*1024){notify('Backup is too large or the ledger is busy.');return}
 let obj;try{obj=JSON.parse(await file.text())}catch{notify('This file is not a valid backup.');return}
 if(obj?.format===MBVault.format){
   try{MBVault.validate(obj)}catch{notify('Unsupported or damaged encrypted backup.');return}
   if(!unlocked&&rawVault()){notify('Unlock your ledger before restoring.');return}
   pendingBackup=obj;
   show('Restore encrypted backup','<form id="restore-encrypted-form"><p class="muted">Enter the passphrase used to create this backup. '+(unlocked?'Restoring will replace your current records.':'The restored ledger will use this passphrase.')+'</p>'+passField('Backup passphrase','pass','current-password')+'<p class="gate-error" id="restore-error" role="alert"></p><button class="btn" type="submit">Decrypt and restore</button></form>');
 }else{
   if(!unlocked){notify('Create an encrypted ledger first to import a legacy backup.');return}
   try{const records=cleanBackup(obj);if(!confirm('This is an older, unencrypted backup. Replace your current records and encrypt them in this vault?'))return;state=records;if(await save()){render();notify('Legacy backup imported and encrypted')}}catch{notify('This file is not a valid Monthly Balance backup.')}
 }
}
// Clear the in-memory key, records, rendered DOM and form fields at lock.
// Backgrounding the app requests a lock immediately after any in-flight save.
const INACTIVITY_MS=5*60*1000;
function markActivity(){if(unlocked)lastActivity=Date.now()}
['pointerdown','keydown','touchstart','scroll'].forEach(event=>document.addEventListener(event,markActivity,{passive:true,capture:true}));
lockTimer=setInterval(()=>{if(unlocked&&(Date.now()-lastActivity>=INACTIVITY_MS))lockNow()},15000);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pendingHiddenAt=Date.now();if(unlocked){if(passkeyAuthActive){$('main').hidden=true;$('nav').hidden=true;$('#header-actions').hidden=true}else lockNow()}}
 else if(unlocked&&(pendingHiddenAt&&Date.now()-pendingHiddenAt>=INACTIVITY_MS))lockNow();
});
// Cross-tab changes invalidate an unlocked copy to avoid stale overwrites.
window.addEventListener('storage',e=>{if(e.key===vaultName&&unlocked&&e.newValue!==storedRaw)lockNow()});
window.addEventListener('pagehide',()=>{if(unlocked&&!busy)lockNow()});
window.addEventListener('pageshow',e=>{if(e.persisted&&unlocked)lockNow()});

// Face ID / passkey is an optional local key-unlock method; the existing encrypted
// vault and passphrase backup format remain unchanged.
const faceIcon='<svg class="passkey-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M9 10h.01M15 10h.01M12 10v4m-3 2c1.5 1.2 4.5 1.2 6 0"/></svg>';
function passkeyEnv(raw){
 const vault=JSON.parse(raw);MBVault.validate(vault);
 return {origin:location.origin,rpId:location.hostname,scope:vaultName,vaultSalt:vault.salt};
}
function getStoredPasskey(raw=rawVault()){
 try{if(!raw)return null;const metadata=JSON.parse(localStorage.getItem(passkeyStorage)||'null');return MBPasskey.validate(metadata,passkeyEnv(raw))}catch{return null}
}
function passkeyGate(){
 return '<div class="passkey-cta"><button class="btn full" id="passkey-unlock">'+faceIcon+' Unlock with Face ID / passkey</button><button class="link-btn" id="toggle-recovery" aria-expanded="false" aria-controls="unlock-form">Use recovery passphrase instead</button></div>';
}
function overviewPasskeyCard(){
 if(!MBPasskey.available()||getStoredPasskey(storedRaw))return '';
 return '<div class="card home-passkey"><div class="home-passkey-copy"><span class="home-passkey-mark">'+faceIcon+'</span><div><strong>Unlock faster with Face ID</strong><p class="small muted">Use a passkey instead of typing your recovery passphrase.</p></div></div><button class="btn secondary full" id="passkey-setup-home">Enable Face ID</button></div>';
}
function passkeySettings(){
 const enabled=!!getStoredPasskey(storedRaw);
 const support=MBPasskey.available();
 return '<div class="passkey-settings"><strong>Face ID / passkey '+(enabled?'· Enabled':'')+'</strong><p class="small muted">'+(enabled?'Use your device’s passkey to unlock the encrypted ledger. Your recovery passphrase is still required to restore backups.':'Set up Face ID or another supported platform passkey. Your recovery passphrase remains available.')+'</p>'+(support?'<button class="btn secondary" id="passkey-setup">'+faceIcon+' '+(enabled?'Replace passkey':'Set up Face ID / passkey')+'</button>':'<p class="small muted">Passkeys are unavailable in this browser. Continue using the passphrase.</p>')+(enabled?'<button class="btn outline" id="passkey-remove">Remove passkey unlock</button>':'')+'</div>';
}
function clearEnrollment(){
 clearTimeout(enrollmentTimer);enrollmentTimer=null;
 if(enrollment?.raw)enrollment.raw.fill(0);
 enrollment=null;
}
function enrollmentError(message){const el=$('#passkey-error');if(el)el.textContent=message;else notify(message)}
function showEnrollmentPassword(remove=false){
 clearEnrollment();
 show(remove?'Remove passkey unlock':'Set up Face ID / passkey','<form id="passkey-verify-form" data-remove="'+(remove?'yes':'no')+'"><p class="muted">'+(remove?'Confirm the recovery passphrase before removing passkey unlock. Your data will remain encrypted.':'First confirm your existing recovery passphrase. It will not be saved in the app. You will then create and confirm a platform passkey.')+'</p>'+passField('Recovery passphrase','pass','current-password')+'<p class="gate-error" id="passkey-error" role="alert"></p><button class="btn" type="submit">Verify passphrase</button></form>');
}
function enrollStep(message=''){
 if(!enrollment||!unlocked)return;
 const registered=!!enrollment.registration;
 show(registered?'Confirm Face ID / passkey':'Create your passkey','<div class="stack-btn"><p class="muted">'+(registered?'Confirm the passkey again to verify that biometric unlocking can actually decrypt your ledger.':'Use Face ID or your device’s supported passkey verification to unlock your ledger next time without typing the recovery passphrase.')+'</p><p class="gate-error" id="passkey-error" role="alert">'+esc(message)+'</p><button class="btn full" id="'+(registered?'passkey-confirm':'passkey-create')+'">'+faceIcon+' '+(registered?'Confirm and enable':'Create passkey')+'</button><p class="small muted">Keep your recovery passphrase for backups. This setup expires after two minutes.</p><button class="btn outline full" id="skip-passkey">Not now</button></div>');
}
function armEnrollmentTimeout(){clearTimeout(enrollmentTimer);enrollmentTimer=setTimeout(()=>{clearEnrollment();if(modal.open)close();notify('Passkey setup expired. Verify your passphrase again.')},120000)}
function startPasskeyPrompt(){passkeyAuthActive=true;setBusy(true)}
function finishPasskeyPrompt(){
 passkeyAuthActive=false;
 if(unlocked){
   if(document.hidden)lockRequested=true;
   else if(!lockRequested){$('main').hidden=false;$('nav').hidden=false;$('#header-actions').hidden=false;lastActivity=Date.now()}
 }
 settleBusy();
}
async function migrateGroceries(original,records,key,salt,raw){
 const migrated=original.tx.some(t=>formerGrocery(t?.category))||(Array.isArray(original.custom)&&original.custom.some(formerGrocery));
 if(!migrated)return raw;
 try{return await writeEnvelope(records,key,salt,raw)}
 catch(e){if(rawVault()!==raw)throw Error('Ledger changed in another window');return raw}
}
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='passkey-verify-form')return;
 e.preventDefault();if(!unlocked||busy)return;
 const pass=f.elements.pass.value;f.elements.pass.value='';
 const remove=f.dataset.remove==='yes',raw=storedRaw;let material=null;
 setBusy(true);
 try{
   if(rawVault()!==raw)throw Error('The ledger changed');
   const env=passkeyEnv(raw);
   material=await MBVault.deriveEnrollmentMaterial(JSON.parse(raw),pass);
   if(!unlocked||lockRequested||rawVault()!==raw)throw Error('The ledger changed');
   if(remove){
      if(confirm('Remove biometric unlocking from this device? You will continue unlocking with your recovery passphrase.')){
        localStorage.removeItem(passkeyStorage);
        if(localStorage.getItem(passkeyStorage))throw Error('Unable to remove passkey');
        close();render();notify('Passkey unlock removed');
      }
      return;
   }
   enrollment={raw:material,env,expected:raw,registration:null};
   material=null;armEnrollmentTimeout();enrollStep();
 }catch{enrollmentError('Could not verify the recovery passphrase. Check it and try again.')}
 finally{if(material)material.fill(0);settleBusy()}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||busy)return;
 if(b.id==='skip-passkey'&&unlocked){clearEnrollment();close();return}
 if((b.id==='passkey-setup'||b.id==='passkey-setup-home')&&unlocked){showEnrollmentPassword(false);return}
 if(b.id==='passkey-remove'&&unlocked){showEnrollmentPassword(true);return}
 if(b.id==='passkey-create'&&enrollment&&unlocked){
   const current=enrollment;startPasskeyPrompt();
   try{
     const registration=await MBPasskey.register(current.env);
     if(enrollment!==current||!unlocked||lockRequested||rawVault()!==current.expected)throw Error('Setup expired');
     current.registration=registration;enrollStep();
   }catch(err){if(enrollment===current)enrollStep('Passkey creation was cancelled or is unavailable. Try again or continue using your recovery passphrase.')}
   finally{finishPasskeyPrompt()}
   return;
 }
 if(b.id==='passkey-confirm'&&enrollment?.registration&&unlocked){
   const current=enrollment;let prf=null;startPasskeyPrompt();
   try{
     prf=await MBPasskey.requestPRF({...current.registration,...current.env});
     if(enrollment!==current||!unlocked||lockRequested||rawVault()!==current.expected)throw Error('Setup expired');
     const wrapper=await MBPasskey.wrap(current.raw,prf,current.registration,current.env);
     // Confirm this is the actual vault encryption key, not merely a successful login.
     const testKey=await MBPasskey.unwrap(wrapper,prf,current.env);
     await MBVault.openWithKey(JSON.parse(current.expected),testKey);
     if(enrollment!==current||!unlocked||lockRequested||rawVault()!==current.expected)throw Error('Setup expired');
     const packed=JSON.stringify(wrapper);localStorage.setItem(passkeyStorage,packed);
     if(localStorage.getItem(passkeyStorage)!==packed)throw Error('Unable to save passkey unlock');
     clearEnrollment();close();render();notify('Face ID / passkey unlock enabled');
   }catch(err){
     if(enrollment===current)enrollStep('Cannot enable encrypted passkey unlock. This provider may not support PRF, or verification was cancelled. Your recovery passphrase still works.');
   }
   finally{prf?.fill(0);finishPasskeyPrompt()}
   return;
 }
 if(b.id==='passkey-unlock'&&!unlocked){
   const raw=rawVault(),m=getStoredPasskey(raw);if(!m){showGate('No compatible passkey is set up. Use your recovery passphrase.');return}
   const env=passkeyEnv(raw);let prf=null;startPasskeyPrompt();
   try{
     prf=await MBPasskey.requestPRF({...m,...env});
     const key=await MBPasskey.unwrap(m,prf,env);
     const opened=await MBVault.openWithKey(JSON.parse(raw),key);
     if(rawVault()!==raw||getStoredPasskey(raw)?.wrapped!==m.wrapped||document.hidden)throw Error('Ledger changed or app left the foreground');
     const records=cleanBackup(opened.value);
     const migrated=await migrateGroceries(opened.value,records,opened.key,opened.salt,raw);
     if(document.hidden)throw Error('App left the foreground');
     openLedger(records,opened.key,opened.salt,migrated);
   }catch{gateError('Passkey unlock was cancelled, unavailable, or could not decrypt this vault. Use your recovery passphrase.')}
   finally{prf?.fill(0);finishPasskeyPrompt()}
 }
});

showGate();
