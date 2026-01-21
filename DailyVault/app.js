const STORAGE_KEY="expense_tracker_v1";
const DEFAULT_CATEGORIES=["Food","Transport","Shopping","Bills","Rent","Health","Entertainment","Education","Travel","Other"];
let expenses=[];let activeView="list";let chartMode="donut";let monthCursor=new Date();

const $=id=>document.getElementById(id);
const els={
  tbody:$("expenseTbody"),emptyState:$("emptyState"),
  viewListBtn:$("viewListBtn"),viewMonthBtn:$("viewMonthBtn"),
  listView:$("listView"),monthView:$("monthView"),
  searchInput:$("searchInput"),fromDate:$("fromDate"),toDate:$("toDate"),
  categoryFilter:$("categoryFilter"),minAmount:$("minAmount"),maxAmount:$("maxAmount"),
  clearFiltersBtn:$("clearFiltersBtn"),applyFiltersBtn:$("applyFiltersBtn"),
  sortBy:$("sortBy"),sortOrder:$("sortOrder"),
  monthTotal:$("monthTotal"),monthCount:$("monthCount"),
  todayTotal:$("todayTotal"),todayCount:$("todayCount"),
  topCategory:$("topCategory"),topCategoryValue:$("topCategoryValue"),
  dialog:$("expenseDialog"),overlay:$("modalOverlay"),form:$("expenseForm"),
  editId:$("editId"),expDate:$("expDate"),expCategory:$("expCategory"),
  expAmount:$("expAmount"),expNotes:$("expNotes"),dialogTitle:$("dialogTitle"),
  closeDialogBtn:$("closeDialogBtn"),cancelBtn:$("cancelBtn"),formHelp:$("formHelp"),
  quickAddBtn:$("quickAddBtn"),openAddBtn:$("openAddBtn"),emptyAddBtn:$("emptyAddBtn"),fab:$("fab"),
  monthTitle:$("monthTitle"),calendarGrid:$("calendarGrid"),prevMonthBtn:$("prevMonthBtn"),nextMonthBtn:$("nextMonthBtn"),
  chartCanvas:$("chartCanvas"),chartLegend:$("chartLegend"),chartModeBtn:$("chartModeBtn"),
  exportCsvBtn:$("exportCsvBtn"),importCsvInput:$("importCsvInput"),resetAllBtn:$("resetAllBtn"),
  toast:$("toast")
};

const uid=()=>`exp_${Math.random().toString(16).slice(2)}_${Date.now()}`;
const isoToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
const fmtMoney=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(n||0));
const monthKey=iso=>iso.slice(0,7);

function load(){try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)expenses=JSON.parse(raw)||[]}catch{}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(expenses));}

let toastTimer=null;
function toast(msg){els.toast.textContent=msg;els.toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>els.toast.hidden=true,2200);}

function refreshCategoryDropdowns(){
  const set=new Set(DEFAULT_CATEGORIES);expenses.forEach(e=>set.add(e.category));
  const cats=[...set].sort((a,b)=>a.localeCompare(b));
  els.categoryFilter.innerHTML=`<option value="all">All</option>`;
  cats.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;els.categoryFilter.appendChild(o);});
  els.expCategory.innerHTML="";
  cats.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;els.expCategory.appendChild(o);});
}

function openDialog(mode="add",e=null){
  els.overlay.hidden=false;
  if(mode==="edit"&&e){
    els.dialogTitle.textContent="Edit Expense";
    els.editId.value=e.id;els.expDate.value=e.date;els.expCategory.value=e.category;
    els.expAmount.value=e.amount;els.expNotes.value=e.notes||"";
  }else{
    els.dialogTitle.textContent="Add Expense";
    els.editId.value="";els.expDate.value=isoToday();els.expCategory.value=DEFAULT_CATEGORIES[0];
    els.expAmount.value="";els.expNotes.value="";
  }
  els.dialog.showModal();els.expAmount.focus();
}
function closeDialog(){els.overlay.hidden=true;if(els.dialog.open)els.dialog.close();}

function setView(v){
  activeView=v;
  const isList=v==="list";
  els.viewListBtn.classList.toggle("active",isList);
  els.viewMonthBtn.classList.toggle("active",!isList);
  els.listView.hidden=!isList;els.monthView.hidden=isList;
  render();
}

function getFilters(){
  return{
    q:(els.searchInput.value||"").trim().toLowerCase(),
    from:els.fromDate.value||"",to:els.toDate.value||"",
    category:els.categoryFilter.value||"all",
    min:els.minAmount.value?Number(els.minAmount.value):null,
    max:els.maxAmount.value?Number(els.maxAmount.value):null,
    sortBy:els.sortBy.value,sortOrder:els.sortOrder.value
  };
}
function applyFiltersAndSort(list){
  const f=getFilters();let out=[...list];
  if(f.q)out=out.filter(e=>(e.notes||"").toLowerCase().includes(f.q));
  if(f.from)out=out.filter(e=>e.date>=f.from);
  if(f.to)out=out.filter(e=>e.date<=f.to);
  if(f.category!=="all")out=out.filter(e=>e.category===f.category);
  if(f.min!=null)out=out.filter(e=>Number(e.amount)>=f.min);
  if(f.max!=null)out=out.filter(e=>Number(e.amount)<=f.max);
  const dir=f.sortOrder==="asc"?1:-1;
  out.sort((a,b)=>{
    if(f.sortBy==="date")return a.date.localeCompare(b.date)*dir;
    if(f.sortBy==="amount")return (Number(a.amount)-Number(b.amount))*dir;
    if(f.sortBy==="category")return a.category.localeCompare(b.category)*dir;
    return 0;
  });
  return out;
}

function renderTable(){
  const filtered=applyFiltersAndSort(expenses);
  els.tbody.innerHTML="";
  els.emptyState.hidden=!!filtered.length;
  filtered.forEach(e=>{
    const tr=document.createElement("tr");
    tr.innerHTML=`<td data-label="Date">${e.date}</td><td data-label="Category">${e.category}</td><td data-label="Amount" class="amount">${fmtMoney(e.amount)}</td>
      <td data-label="Notes" class="notes">${e.notes?e.notes:"—"}</td><td data-label="Actions"></td>`;
    const td=tr.lastElementChild;
    const wrap=document.createElement("div");wrap.className="row-actions";
    const eb=document.createElement("button");eb.className="icon-btn";eb.type="button";eb.textContent="Edit";
    eb.addEventListener("click",()=>openDialog("edit",e));
    const db=document.createElement("button");db.className="icon-btn";db.type="button";db.textContent="Delete";
    db.addEventListener("click",()=>{if(confirm("Delete this expense?")){expenses=expenses.filter(x=>x.id!==e.id);save();toast("Deleted");render();}});
    wrap.appendChild(eb);wrap.appendChild(db);td.appendChild(wrap);
    els.tbody.appendChild(tr);
  });
}

function renderMonthView(){
  const y=monthCursor.getFullYear(),m=monthCursor.getMonth();
  els.monthTitle.textContent=new Intl.DateTimeFormat("en-IN",{month:"long",year:"numeric"}).format(monthCursor);
  const first=new Date(y,m,1);const start=first.getDay();
  const dim=new Date(y,m+1,0).getDate();
  els.calendarGrid.innerHTML="";
  for(let i=0;i<42;i++){
    const day=i-start+1;
    const btn=document.createElement("button");
    btn.type="button";btn.className="cal-day";
    if(day<1||day>dim){btn.disabled=true;btn.style.opacity="0.35";els.calendarGrid.appendChild(btn);continue;}
    const iso=`${y}-${String(m+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    const items=expenses.filter(e=>e.date===iso);
    const sum=items.reduce((a,e)=>a+Number(e.amount),0);
    btn.innerHTML=`<div class="cal-num">${day}</div>${items.length?`<div class="cal-pill">${items.length} item(s)</div>`:""}<div class="cal-sum">${sum?fmtMoney(sum):"—"}</div>`;
    btn.addEventListener("click",()=>{if(!items.length){toast("No expenses on this day.");return;}
      els.fromDate.value=iso;els.toDate.value=iso;setView("list");toast(`Showing ${iso}`);});
    els.calendarGrid.appendChild(btn);
  }
}

function renderSummary(){
  const today=isoToday();
  const month=monthKey(today);
  const monthItems=expenses.filter(e=>monthKey(e.date)===month);
  const monthTotal=monthItems.reduce((a,e)=>a+Number(e.amount),0);
  const todayItems=expenses.filter(e=>e.date===today);
  const todayTotal=todayItems.reduce((a,e)=>a+Number(e.amount),0);
  const map=new Map();monthItems.forEach(e=>map.set(e.category,(map.get(e.category)||0)+Number(e.amount)));
  let top="—",val=0;for(const [k,v] of map.entries()){if(v>val){val=v;top=k;}}
  els.monthTotal.textContent=fmtMoney(monthTotal);els.monthCount.textContent=`${monthItems.length} expenses`;
  els.todayTotal.textContent=fmtMoney(todayTotal);els.todayCount.textContent=`${todayItems.length} expenses`;
  els.topCategory.textContent=top;els.topCategoryValue.textContent=fmtMoney(val);
}

function categoryTotals(list){
  const m=new Map();list.forEach(e=>m.set(e.category,(m.get(e.category)||0)+Number(e.amount)));
  return [...m.entries()].sort((a,b)=>b[1]-a[1]);
}

function drawChart(){
  const c=els.chartCanvas;const ctx=c.getContext("2d");
  const rect=c.getBoundingClientRect();const dpr=window.devicePixelRatio||1;
  c.width=Math.floor(rect.width*dpr);c.height=Math.floor(Math.min(rect.width*0.75,360)*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.width*0.7;
  ctx.clearRect(0,0,w,h);
  const filtered=applyFiltersAndSort(expenses);
  const totals=categoryTotals(filtered);
  const total=totals.reduce((a,x)=>a+x[1],0);
  els.chartLegend.innerHTML="";
  if(!totals.length){els.chartLegend.innerHTML=`<div class="legend-item"><span>No data</span><span>—</span></div>`;return;}
  totals.slice(0,8).forEach(([cat,val])=>{
    const div=document.createElement("div");div.className="legend-item";
    div.innerHTML=`<span>${cat}</span><span>${fmtMoney(val)}</span>`;els.chartLegend.appendChild(div);
  });
  if(chartMode==="donut"){
    const cx=w/2,cy=h/2,r=Math.min(w,h)*0.32;
    let start=-Math.PI/2;
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.lineWidth=r*0.35;ctx.strokeStyle="rgba(255,255,255,0.08)";ctx.stroke();
    totals.forEach(([_,val],i)=>{
      const ang=(val/total)*Math.PI*2;
      ctx.beginPath();ctx.arc(cx,cy,r,start,start+ang);ctx.lineWidth=r*0.35;
      ctx.strokeStyle=`hsla(${(i*55)%360},80%,60%,0.9)`;ctx.stroke();start+=ang;
    });
    ctx.fillStyle="rgba(255,255,255,0.9)";ctx.font="700 16px system-ui";ctx.textAlign="center";ctx.fillText("Total",cx,cy-6);
    ctx.fillStyle="rgba(255,255,255,0.75)";ctx.font="700 18px system-ui";ctx.fillText(fmtMoney(total),cx,cy+18);
  }else{
    const pad=18, areaW=w-pad*2, areaH=h-pad*2;
    const items=totals.slice(0,7);const max=Math.max(...items.map(x=>x[1]));
    const barW=areaW/items.length;
    ctx.fillStyle="rgba(255,255,255,0.04)";ctx.fillRect(pad,pad,areaW,areaH);
    items.forEach(([cat,val],i)=>{
      const bh=(val/max)*(areaH*0.82);
      const x=pad+i*barW+barW*0.14, y=pad+areaH-bh-12, bw=barW*0.72;
      ctx.fillStyle=`hsla(${(i*55)%360},80%,60%,0.9)`;ctx.fillRect(x,y,bw,bh);
      ctx.fillStyle="rgba(255,255,255,0.7)";ctx.font="12px system-ui";ctx.textAlign="center";
      ctx.fillText(cat.slice(0,8),x+bw/2,pad+areaH);
    });
  }
}

function toCSV(list){
  const header=["date","category","amount","notes"];
  const esc=s=>{s=String(s??"");return (s.includes(",")||s.includes('"'))?`"${s.replace(/"/g,'""')}"`:s;}
  const rows=list.map(e=>[e.date,e.category,String(e.amount),(e.notes||"").replace(/\n/g," ").trim()]);
  return [header.map(esc).join(","),...rows.map(r=>r.map(esc).join(","))].join("\n");
}
function downloadFile(name,text){
  const blob=new Blob([text],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");
  a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
function splitCSVLine(line){
  const res=[];let cur="",q=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch==='\"'&&line[i+1]==='\"'){cur+='\"';i++;continue;}
    if(ch==='\"'){q=!q;continue;}
    if(ch===','&&!q){res.push(cur);cur="";continue;}
    cur+=ch;
  }
  res.push(cur);return res;
}
function parseCSV(text){
  const lines=text.split(/\r?\n/).filter(Boolean);if(!lines.length)return[];
  const head=splitCSVLine(lines[0]).map(x=>x.trim().toLowerCase());
  const idd=head.indexOf("date"),idc=head.indexOf("category"),ida=head.indexOf("amount"),idn=head.indexOf("notes");
  const out=[];
  for(let i=1;i<lines.length;i++){
    const cols=splitCSVLine(lines[i]);
    const date=cols[idd]||"";const category=cols[idc]||"Other";const amount=Number(cols[ida]||0);
    const notes=idn>=0?(cols[idn]||""):"";
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
    if(!Number.isFinite(amount))continue;
    out.push({id:uid(),date,category,amount:Math.max(0,amount),notes});
  }
  return out;
}

function render(){
  refreshCategoryDropdowns();
  renderSummary();
  if(activeView==="list")renderTable(); else renderMonthView();
  drawChart();
}

function init(){
  load();
  if(!expenses.length){
    expenses=[{id:uid(),date:isoToday(),category:"Food",amount:120,notes:"Breakfast"},
              {id:uid(),date:isoToday(),category:"Transport",amount:80,notes:"Bus"}];
    save();
  }
  refreshCategoryDropdowns();

  const openAdd=()=>openDialog("add");
  els.quickAddBtn.addEventListener("click",openAdd);
  els.openAddBtn.addEventListener("click",openAdd);
  els.emptyAddBtn.addEventListener("click",openAdd);
  els.fab.addEventListener("click",openAdd);

  els.closeDialogBtn.addEventListener("click",closeDialog);
  els.cancelBtn.addEventListener("click",closeDialog);
  els.overlay.addEventListener("click",closeDialog);

  els.form.addEventListener("submit",(e)=>{
    e.preventDefault();
    const id=els.editId.value.trim();
    const date=els.expDate.value, category=els.expCategory.value, amount=Number(els.expAmount.value);
    const notes=(els.expNotes.value||"").trim();
    if(!date||!category||!Number.isFinite(amount)||amount<=0){els.formHelp.textContent="Enter valid amount > 0";return;}
    if(id){
      const idx=expenses.findIndex(x=>x.id===id);
      if(idx>=0)expenses[idx]={...expenses[idx],date,category,amount,notes};
      toast("Updated");
    }else{
      expenses.unshift({id:uid(),date,category,amount,notes});
      toast("Added");
    }
    save();closeDialog();render();
  });

  els.viewListBtn.addEventListener("click",()=>setView("list"));
  els.viewMonthBtn.addEventListener("click",()=>setView("month"));

  els.applyFiltersBtn.addEventListener("click",render);
  els.clearFiltersBtn.addEventListener("click",()=>{
    els.searchInput.value="";els.fromDate.value="";els.toDate.value="";
    els.categoryFilter.value="all";els.minAmount.value="";els.maxAmount.value="";
    toast("Filters cleared");render();
  });
  els.sortBy.addEventListener("change",render);
  els.sortOrder.addEventListener("change",render);

  els.chartModeBtn.addEventListener("click",()=>{
    chartMode=chartMode==="donut"?"bar":"donut";
    els.chartModeBtn.setAttribute("aria-pressed",chartMode==="bar"?"true":"false");
    toast(`Chart: ${chartMode.toUpperCase()}`);drawChart();
  });

  els.prevMonthBtn.addEventListener("click",()=>{monthCursor=new Date(monthCursor.getFullYear(),monthCursor.getMonth()-1,1);renderMonthView();});
  els.nextMonthBtn.addEventListener("click",()=>{monthCursor=new Date(monthCursor.getFullYear(),monthCursor.getMonth()+1,1);renderMonthView();});

  els.exportCsvBtn.addEventListener("click",()=>{
    downloadFile(`expenses_${isoToday()}.csv`,toCSV(expenses));
    toast("CSV exported");
  });

  els.importCsvInput.addEventListener("change",async (ev)=>{
    const file=ev.target.files?.[0];if(!file)return;
    const text=await file.text();
    const imported=parseCSV(text);
    if(!imported.length){toast("No valid rows");ev.target.value="";return;}
    if(confirm(`Import ${imported.length} expense(s)? This will ADD to your data.`)){
      expenses=[...imported,...expenses];save();toast("Imported");render();
    }
    ev.target.value="";
  });

  els.resetAllBtn.addEventListener("click",()=>{
    if(confirm("Delete all saved expenses?")){expenses=[];save();toast("Cleared");render();}
  });

  window.addEventListener("resize",drawChart);
  document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&els.dialog.open)closeDialog();});

  render();
}

init();



