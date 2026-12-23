/* Local, reversible Student reader demonstrations. */
(function(M) {
  "use strict";
  if(!M) return;
  const {bits,hex}=M;
  function el(p,tag,cls="",text="") {
    const e=document.createElement(tag);
    e.className=cls;
    e.textContent=text;
    p.append(e);
    return e;
  }
  const div=(p,c="")=>el(p,"div",c);
  const tools=p=>div(p,"lt-tools");
  function button(p,label,fn,cls="") {
    const b=el(p,"button",cls,label);
    b.type="button"; b.onclick=fn;
    return b;
  }
  function select(p,label,items,change,index=0) {
    const s=el(el(p,"label","",label),"select");
    items.forEach((v,i)=>s.add(new Option(v,i)));
    s.selectedIndex=index;
    s.onchange=()=>change(s.selectedIndex);
    return s;
  }
  function svg(p,tag,attrs,text="") {
    const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    e.textContent=text; p.append(e); return e;
  }
  const picture=(p,w,h)=>svg(p,"svg",{viewBox:`0 0 ${w} ${h}`,"aria-hidden":"true",focusable:"false"});
  function facts(p,values) {
    const list=el(p,"dl","lt-facts");
    for(const [k,v] of Object.entries(values)) {
      const item=div(list);
      el(item,"dt","",k); el(item,"dd","",v);
    }
  }
  function flow(p,path) {
    if(!path.length) return;
    const row=div(p,"lt-flow");
    path.forEach((s,i)=>{
      if(i) el(row,"span","","→");
      el(row,"strong","",s);
    });
  }
  function fold(p,title) {
    const d=el(p,"details","lt-more");
    el(d,"summary","",title);
    return d;
  }
  function table(p,labels,rows) {
    const t=el(p,"table"),head=el(el(t,"thead"),"tr");
    labels.forEach(s=>el(head,"th","",s).scope="col");
    const body=el(t,"tbody");
    rows.forEach(row=>{
      const tr=el(body,"tr");
      row.forEach((s,i)=>{if(i)el(tr,"td","",s);else el(tr,"th","",s).scope="row";});
    });
    return body;
  }
  function announce(p) {
    const out=div(p,"lt-sr"); out.setAttribute("role","status");
    return msg=>{out.textContent=msg;};
  }
  const summary=v=>Object.entries(v).map(([k,x])=>k+" "+x).join(", ");

  function mapPanel(p,key) {
    const cases=M.maps[key],saved=new Map(),speak=announce(p);
    let m=cases[0],guided=false,rotated=false,s,cells,layout,active=0,sweep;
    const mode=cases.length>1?select(tools(p),"Function",cases.map(x=>x.name),i=>{
      m=cases[i];guided=rotated=false;open();
    }):null;
    const formula=el(p,"p","lt-formula"),board=div(p,"lt-board"),help=el(p,"p","lt-help");
    const bar=tools(p);
    const check=button(bar,"Check group",accept,"lt-primary");
    const clear=button(bar,"Clear draft",()=>{s.draft=[];draw();});
    const join=button(bar,"Join edges",()=>{
      const old=cells.map(b=>b.getBoundingClientRect().left);
      rotated=!rotated; arrange(); draw(help.textContent);
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches) cells.forEach((b,i)=>{
        const dx=old[i]-b.getBoundingClientRect().left;
        b.animate?.([{transform:`translateX(${dx}px)`},{transform:"none"}],{duration:360,easing:"ease-out"});
      });
    });
    const msg=el(p,"p","lt-note"),expression=div(p,"lt-result"),progress=el(p,"p","lt-help"),ledger=div(p,"lt-ledger");
    const toolbar=tools(p);
    const undo=button(toolbar,"Undo",()=>travel("past","future"));
    const redo=button(toolbar,"Redo",()=>travel("future","past"));
    const hint=button(toolbar,"Hint",()=>{
      const hints=key==="kmap3"?["Compare 00 and 10. How many bits change?","C stays 0 in both outside columns.","Try m0, m2, m4 and m6 together."]:
        ["Begin with a required cell. Neighbours differ in one bit.","Look for the largest rectangle. Overlap is allowed."];
      const next=m.groups.find(g=>g.some(x=>m.targets.includes(x)&&!s.groups.some(h=>h.includes(x))));
      draw(hints[s.hint++] || (next?"Try "+next.map(i=>"m"+i).join(", ")+".":"Can any term be removed?"));
    });
    const guide=button(toolbar,"Guided steps",()=>{guided=!guided;open();});
    const step=button(toolbar,"Preview next group",()=>{
      if(s.draft.length) accept();
      else {s.draft=m.groups[s.groups.length].slice();draw("Preview · "+M.group(m,s.draft).reason+".");}
    });
    const compare=key==="two-solutions"?button(toolbar,"Save cover",()=>{
      s.saved=M.cover(m,s.groups).expression;commit([]);draw("Cover saved. Try a different set of pairs.");
    }):null;
    button(toolbar,"Reset",()=>{saved.clear();guided=rotated=false;active=0;m=cases[0];if(mode)mode.selectedIndex=0;open();});
    const truth=fold(p,"Compare all assignments");
    const rows=div(truth,"lt-scroll"); rows.tabIndex=0;
    if(key==="essential") {
      const d=fold(p,"Which cells force a prime?"),all=M.primes(m);
      table(d,["Cell","Prime owners"],m.ones.map(i=>["m"+i,all.filter(g=>g.includes(i)).map(g=>M.group(m,g).term).join(", ")]));
    }
    function travel(from,to) {
      if(!s[from].length)return;
      s[to].push(s.groups);s.groups=s[from].pop();s.draft=[];draw();
    }
    function commit(groups) {
      s.past.push(s.groups);s.future=[];s.groups=groups;s.draft=[];
    }
    function accept() {
      const g=s.draft.slice().sort((a,b)=>a-b),term=M.group(m,g);
      if(term.error)return draw(term.error,true);
      const same=s.groups.findIndex(a=>String(a)===String(g));
      if(same>=0)return draw(`Already counted as group ${same+1}.`);
      const adds=g.some(i=>m.targets.includes(i)&&!s.groups.some(a=>a.includes(i)));
      commit([...s.groups,g]);
      draw((adds?"Accepted. ":"Valid but redundant. ")+term.reason+" → "+term.term+".");
    }
    function toggle(i) {
      if(guided)return;
      s.draft=s.draft.includes(i)?s.draft.filter(x=>x!==i):[...s.draft,i];draw();
    }
    function arrange() {
      const cols=rotated?[2,0,1,3]:M.gray;
      const axis=m.vars.length===3?[0,1]:M.gray;
      layout=axis.flatMap(r=>cols.map(c=>4*r+c));
      layout.forEach((i,j)=>{cells[i].style.gridArea=`${2+Math.floor(j/4)} / ${2+j%4}`;});
      board.querySelectorAll(".lt-col").forEach((h,j)=>{h.textContent=bits(cols[j],2);});
      join.textContent=rotated?"Original order":"Join edges";
      help.textContent=rotated?`10 and 00 differ only in ${m.vars.at(-2)}. ${m.vars.at(-1)} stays 0. The outside columns were neighbours all along.`:
        "Tap cells or drag across them. Arrow keys wrap around the map. Space selects a cell.";
    }
    function open() {
      const id=m.name+guided;
      if(!saved.has(id))saved.set(id,{groups:[],draft:[],past:[],future:[],hint:0});
      s=saved.get(id);
      formula.textContent=`${m.name.startsWith("D")||m.name==="Q⁺"?m.name:"F"}(${m.vars.join(", ")}) = Σm(${m.ones.join(", ")})`+
        (m.optional.length?" + Σd("+m.optional.join(", ")+")":"");
      board.replaceChildren();
      board.setAttribute("role","group");board.setAttribute("aria-label","Karnaugh map");
      el(board,"span","lt-axes",m.vars.slice(0,-2).join("")+" / "+m.vars.slice(-2).join(""));
      M.gray.forEach(()=>el(board,"span","lt-col"));
      (m.vars.length===3?[0,1]:M.gray).forEach((r,j)=>{
        el(board,"span","lt-row",bits(r,m.vars.length-2)).style.gridArea=`${j+2} / 1`;
      });
      cells=m.rows.map(i=>{
        const b=button(board,"",()=>toggle(i),"lt-cell");
        b.dataset.cell=i;
        el(b,"small","","m"+i);
        el(b,"strong","",m.optional.includes(i)?"d":+m.ones.includes(i));
        el(b,"span","lt-members");
        b.onfocus=()=>{cells[active].tabIndex=-1;active=i;b.tabIndex=0;};
        b.onkeydown=e=>{
          const k=layout.indexOf(i);
          const to={ArrowRight:k-k%4+(k+1)%4,ArrowLeft:k-k%4+(k+3)%4,ArrowUp:(k+layout.length-4)%layout.length,ArrowDown:(k+4)%layout.length};
          if(e.key==="Escape"){s.draft=[];draw();}
          if(e.key in to){e.preventDefault();cells[layout[to[e.key]]].focus();}
        };
        return b;
      });
      arrange();draw();
    }
    board.onpointerdown=e=>{
      const b=e.target.closest("[data-cell]");
      if(!b||guided||e.button!==0||!e.isPrimary)return;
      sweep={id:e.pointerId,start:+b.dataset.cell,seen:new Set(),old:s.draft};
    };
    board.onpointermove=e=>{
      if(!sweep||e.pointerId!==sweep.id||!e.buttons)return;
      const b=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-cell]");
      if(!b||!board.contains(b))return;
      const i=+b.dataset.cell;
      if(!sweep.seen.size&&sweep.start===i)return;
      if(!sweep.seen.size)board.setPointerCapture(e.pointerId);
      if(sweep.seen.has(i))return;
      sweep.seen.add(sweep.start);sweep.seen.add(i);
      s.draft=[...new Set([...sweep.old,...sweep.seen])];draw();
    };
    board.onpointerup=()=>{sweep=null;};
    board.onpointercancel=()=>{if(sweep){s.draft=sweep.old;sweep=null;draw();}};
    function draw(message="",error=false) {
      const {groups,draft}=s,result=M.cover(m,groups);
      cells.forEach((b,i)=>{
        const members=groups.flatMap((g,j)=>g.includes(i)?[j+1]:[]);
        const value=m.optional.includes(i)?"optional":+m.ones.includes(i);
        b.tabIndex=i===active?0:-1;
        b.setAttribute("aria-pressed",draft.includes(i));b.setAttribute("aria-disabled",guided);
        b.setAttribute("aria-label",`m${i}, ${bits(i,m.vars.length)}, value ${value}`+(members.length?", groups "+members.join(", "):""));
        b.classList.toggle("lt-covered",!!members.length);
        b.lastChild.textContent=members.length?"G"+members.join("·"):"";
      });
      board.querySelectorAll(".lt-outline").forEach(node=>node.remove());
      groups.forEach((g,j)=>g.forEach(i=>{
        const k=layout.indexOf(i),x=k%4;
        const box=el(board,"span","lt-outline");
        box.style.gridArea=cells[i].style.gridArea;
        box.style.setProperty("--inset",(2+(j%3)*3)+"px");
        box.style.borderColor=["var(--sea)","var(--navy)","var(--focus)"][j%3];
        const adjacent=[k-4,x===3?-1:k+1,k+4,x===0?-1:k-1];
        ["Top","Right","Bottom","Left"].forEach((side,t)=>{
          if(g.includes(layout[adjacent[t]])){box.style["border"+side]="none";box.style["margin"+side]="-3px";}
        });
      }));
      check.hidden=clear.hidden=hint.hidden=guided;
      step.hidden=!guided;step.disabled=groups.length>=m.groups.length;
      step.textContent=draft.length?"Accept step":"Preview next group";
      guide.textContent=guided?"Return to my map":"Guided steps";
      undo.disabled=!s.past.length;redo.disabled=!s.future.length;
      if(compare)compare.disabled=guided||!!result.errors.length;
      msg.classList.toggle("lt-error",error);
      msg.textContent=message||(draft.length?"Selected · "+draft.map(i=>"m"+i).join(", "):guided?"Guided solution. Your own groups are saved.":"Group "+(m.pos?"zeros":"ones")+". Overlap is allowed.");
      expression.textContent=(result.expression||"No terms yet")+(groups.length?"   ·   Cost "+result.cost:"");
      progress.textContent=result.errors.length?"Uncovered · "+result.errors.join(", "):
        `Equivalent on all ${m.rows.length-m.optional.length} required rows. `+(result.cost===m.minimum?"Minimum cost.":`A lower cost is possible (${m.minimum}).`);
      if(s.saved)progress.textContent+=" Saved · "+s.saved;
      ledger.replaceChildren();
      groups.forEach((g,j)=>{
        const row=div(ledger,"lt-group");
        const redundant=!g.some(i=>m.targets.includes(i)&&!groups.some((a,k)=>k!==j&&a.includes(i)));
        el(row,"span","",`G${j+1}  {${g.join(", ")}} · ${result.terms[j].reason} → ${result.terms[j].term}${redundant?" · redundant":""}`);
        if(!guided)button(row,"Remove",()=>{
          commit(groups.filter((_,k)=>k!==j));draw("Removed group "+(j+1));check.focus();
        }).setAttribute("aria-label","Remove group "+(j+1));
      });
      rows.replaceChildren();
      table(rows,[m.vars.join(""),"Target","Yours","Check"],m.rows.map(i=>[bits(i,m.vars.length),m.optional.includes(i)?"d":+m.ones.includes(i),
        result.output[i],m.optional.includes(i)?"Free":result.errors.includes(i)?"Missing":"OK"]));
      speak(msg.textContent+" "+progress.textContent);
    }
    open();
  }

  function logicPanel(p,key) {
    const [labels,initial,options,first=0]=M.logicInputs[key];
    const speak=announce(p),controls=tools(p);
    let number=initial,mode=first;
    const menu=options?select(controls,key==="ventilation"?"Present state":"View",options,i=>{mode=i;draw();},first):null;
    const row=tools(p);
    const toggles=labels.map((label,i)=>button(row,label,()=>{
      number^=1<<(labels.length-1-i);draw();
    }));
    let address;
    if(key==="memory-map"||key==="decode-2d") {
      const l=el(controls,"label","","Address · hex");
      address=el(l,"input");
      address.maxLength=key==="memory-map"?4:3;address.size=5;address.spellcheck=false;
      address.oninput=()=>{
        const valid=/^[a-f0-9]+$/i.test(address.value);
        address.setAttribute("aria-invalid",!valid);
        if(valid){number=parseInt(address.value,16);draw();}
        else speak("Enter a hexadecimal address.");
      };
      if(key==="memory-map") {
        button(row,"Flip a12",()=>{number^=4096;syncAddress();draw();});
        button(row,"Flip a0",()=>{number^=1;syncAddress();draw();});
      }
    }
    function syncAddress(){
      if(address){address.value=hex(number,address.maxLength);address.removeAttribute("aria-invalid");}
    }
    const graphic=div(p,"lt-graphic"),description=el(p,"p","lt-note"),bar=tools(p);
    if(key==="ventilation")button(bar,"Advance repaired state",()=>{
      mode=options.indexOf(M.logic(key,number,mode).values.Repaired);menu.selectedIndex=mode;draw();
    });
    if(key==="read-circuit")button(bar,"Try 001",()=>{number=1;draw();});
    button(bar,"Reset",()=>{number=initial;mode=first;if(menu)menu.selectedIndex=first;syncAddress();draw();});
    function draw(){
      toggles.forEach((b,i)=>{
        const bit=bits(number,labels.length)[i];
        b.textContent=labels[i]+" = "+bit;
        b.setAttribute("aria-pressed",bit==="1");
      });
      const r=M.logic(key,number,mode);
      graphic.replaceChildren();
      if(r.branches) r.branches.forEach((set,i)=>{
        const net=div(graphic,"lt-net");
        el(net,"strong","",i?"Pull-down · nMOS to ground":"Pull-up · pMOS to VDD");
        set.forEach(({route,closed})=>{
          const line=div(net,"lt-route"+(closed?" lt-connected":""));
          for(const v of route) {
            const on=+bits(number,labels.length)[labels.indexOf(v)]===i;
            el(line,"span",on?"lt-on":"",v+(on?" on":" off"));
          }
          el(line,"b","",closed?"Connected":"Open");
        });
      });
      if(["mux-tree","dec-tree","tg-tree"].includes(key)) {
        const decoder=key==="dec-tree",count=decoder?8:key==="tg-tree"?2:4;
        const bank=Math.floor(number/count)%count,offset=number%count;
        const diagram=picture(graphic,320,count*31+12),mid=count*31/2+6;
        for(let i=0;i<count;i++){
          const y=i*31+21,live=bank===i&&(!decoder||number>=64);
          const from=decoder?`Bank ${i}`:`d${i*count+offset}`;
          svg(diagram,"path",{d:`M64 ${y} H110 L194 ${mid} H228`,class:"lt-wire"});
          svg(diagram,"text",{x:5,y:y+4,class:live?"lt-bold":""},from);
        }
        if(!decoder||number>=64)svg(diagram,"path",{d:`M64 ${bank*31+21} H110 L194 ${mid} H228`,class:"lt-wire lt-active"});
        svg(diagram,"text",{x:234,y:mid+4,class:"lt-bold"},r.path[2]);
      }
      flow(graphic,r.path);facts(graphic,r.values);
      description.textContent=r.note;speak(r.path.join(", ")+". "+summary(r.values));
    }
    syncAddress();draw();
  }

  function windowPanel(p,key) {
    const speak=announce(p),bar=tools(p),short=key==="short-path";
    const path=select(bar,"Path",["1 · Adder","2 · Direct wire"],draw,+short);
    function field(label,min,max,value) {
      const input=el(el(bar,"label","",label),"input");
      Object.assign(input,{type:"number",min,max,value,step:1,required:true});
      input.oninput=draw;return input;
    }
    const period=field("Period (ps)",150,4000,1745);
    const delay=short?field("Added to path 2 (ps)",0,100,0):null;
    const graphic=div(p,"lt-graphic"),status=el(p,"p","lt-note");
    const actions=tools(p);
    button(actions,"Set 3490 ps",()=>{period.value=3490;draw();});
    if(short)button(actions,"Add 15 ps",()=>{path.selectedIndex=1;delay.value=15;draw();});
    button(actions,"Reset",()=>{period.value=1745;if(delay)delay.value=0;path.selectedIndex=+short;draw();});
    function draw(){
      graphic.replaceChildren();
      if(!period.validity.valid||delay&&!delay.validity.valid){
        status.textContent="Use whole ps. Period 150–4000, added delay 0–100.";speak(status.textContent);return;
      }
      const i=path.selectedIndex,t=+period.value,r=M.timing(i,t,delay?+delay.value:0);
      const chart=picture(graphic,320,short?126:68);
      function gauge(y,name,actual,limit){
        const scale=288/Math.max(actual,limit,1);
        svg(chart,"text",{x:12,y},name);
        svg(chart,"rect",{x:12,y:y+9,width:288,height:12,fill:"var(--edge)"});
        svg(chart,"rect",{x:12,y:y+9,width:actual*scale,height:12,fill:"var(--sea)"});
        svg(chart,"path",{d:`M${12+scale*limit} ${y+4} v23`,class:"lt-limit"});
      }
      gauge(19,`Latest ${r.latest} · deadline ${t-55} ps`,r.latest,t-55);
      if(short)gauge(79,`Earliest ${r.earliest} · hold limit 65 ps`,r.earliest,65);
      const slack=v=>`${v>=0?"+":""}${v} ps · ${v<0?"Fail":"Pass"}`;
      facts(graphic,{"Required period":r.required+" ps","Setup slack":slack(r.setup),...short?{"Hold slack":slack(r.hold)}:{}});
      status.textContent=(short?"Separate scales. Moving the next edge cannot change the hold check at launch. ":"Setup requires the latest arrival plus 55 ps. ")+
        "Path 1 sets the setup bound at 1745 ps (about 573 MHz). Zero skew assumed.";
      speak("Path "+(i+1)+". Setup "+slack(r.setup)+(short?". Hold "+slack(r.hold):""));
    }
    draw();
  }

  function waveform(p,frames,index,seek) {
    const names=Object.keys(frames[0].values).filter(k=>frames.every(f=>["0","1","X"].includes(String(f.values[k]))));
    if(!names.length)return;
    const detector=frames[0].values.Mealy!==undefined;
    const timed=frames.every(f=>/^\d+ ns$/.test(f.label));
    const times=frames.map((f,i)=>detector?(i?Number(f.label.match(/(\d+) ns$/)[1]):5):timed?parseInt(f.label,10):i);
    const end=times.at(-1)+(times.at(-1)-times.at(-2)||1);
    const width=370,left=86,dx=(width-left-7)/(end-times[0]);
    const x=i=>left+((times[i]??end)-times[0])*dx;
    const height=names.length*28+24;
    const graph=picture(p,width,height);
    graph.classList.add("lt-wave");
    svg(graph,"rect",{x:x(index),y:1,width:x(index+1)-x(index),height:height-20,fill:"var(--gold)",opacity:.36});
    frames.forEach((f,i)=>{
      if(!detector||i%2===0)svg(graph,"path",{d:`M${x(i)} 0V${height-18}`,class:"lt-guide"});
    });
    names.forEach((name,j)=>{
      const y=7+j*28;
      svg(graph,"text",{x:2,y:y+11},name);
      let path="";
      frames.forEach((f,i)=>{
        const value=f.values[name];
        if(value==="X")svg(graph,"text",{x:x(i)+2,y:y+11},"X");
        else path+=`${!i||frames[i-1].values[name]==="X"?"M":"L"}${x(i)} ${y+14*(1-value)}H${x(i+1)}`;
      });
      svg(graph,"path",{d:path,class:"lt-wire lt-active"});
    });
    svg(graph,"path",{d:`M${x(index)} 0 V${height-18}`,class:"lt-limit"});
    svg(graph,"text",{x:left,y:height-3},detector?"Reset · 5 ns":frames[0].label);
    svg(graph,"text",{x:width-6,y:height-3,"text-anchor":"end"},detector?times.at(-1)+" ns":frames.at(-1).label);
    graph.onclick=e=>{
      const pos=(e.clientX-graph.getBoundingClientRect().left)*width/graph.getBoundingClientRect().width;
      seek(Math.max(0,frames.findLastIndex((_,i)=>x(i)<=pos)));
    };
  }

  function datapath(p,f) {
    const {driver,dest,word,signals,edge}=f.transfer;
    const chart=picture(p,320,182);
    const nodes=[["PC",0,0],["MAR",1,0],["Memory",2,0],["IR",3,0],["A",0,1],["ALU",1,1],["B",2,1],["OUT",3,1]];
    svg(chart,"rect",{x:3,y:76,width:314,height:30,rx:3,fill:"var(--navy)"});
    svg(chart,"text",{x:160,y:96,"text-anchor":"middle",class:"lt-bus"},`W  ${word}   ·   ${signals}`);
    nodes.forEach(([name,col,row])=>{
      const x=col*80+5,y=row?132:4;
      const from=name===driver,to=name===dest,linked=from||to&&driver!=="None";
      const arrow=from?!row:!!row,cx=x+35,cy=row?119:63;
      svg(chart,"path",{d:`M${cx} ${row?106:50} v26`,class:linked?"lt-wire lt-active":"lt-wire"});
      if(linked)svg(chart,"path",{d:`M${cx-5} ${cy+(arrow?-4:4)} l5 ${arrow?6:-6} l5 ${arrow?-6:6}`,class:"lt-wire lt-active"});
      svg(chart,"rect",{x,y,width:70,height:46,rx:3,class:from?"lt-source":to?"lt-dest":"lt-block"});
      svg(chart,"text",{x:cx,y:y+17,"text-anchor":"middle"},name);
      svg(chart,"text",{x:cx,y:y+35,"text-anchor":"middle",class:"lt-bold"},f.values[name]??(from?word:"—"));
    });
    facts(p,f.values);
    el(p,"p","lt-help",`${driver==="None"?"No driver":driver+" drives "+word} · ${dest} ${edge?"updated":"pending"} · hex`);
  }

  function tracePanel(p,key,box) {
    const speak=announce(p),settings=tools(p);
    const operands=M.arithmetic[key],fsm=["det-moore","det-mealy","fsm-analysis"].includes(key);
    let index=0,frames,option=0,custom,timer=null;
    const examples=operands?.map(([a,b,w=4,s])=>bits(a,w)+(s?" − ":" + ")+bits(b,w))||
      (key==="ripple-transient"?["Example · 3 ns","Figure · 2 ns"]:[]);
    const preset=examples.length>1?select(settings,"Example",examples,i=>{option=i;custom=null;start();}):null;
    let stream;
    if(fsm) {
      const lab=el(settings,"label","","Input bits");
      stream=el(lab,"input");stream.maxLength=24;stream.size=19;stream.inputMode="numeric";
      stream.defaultValue=key==="fsm-analysis"?"100":"010110010110110100";
      stream.value=stream.defaultValue;
      stream.oninput=()=>{pause();stream.setCustomValidity("");};
      button(settings,"Use bits",()=>{
        if(!/^[01]{1,24}$/.test(stream.value)){
          stream.setCustomValidity("Enter 1 to 24 binary digits.");stream.reportValidity();return;
        }
        custom=stream.value;start();
      });
    }
    const bitButtons=[];
    if(key==="latch-vs-ff"){
      const edit=tools(fold(p,"Change D between edges"));
      for(const slot of [3,7,11,15]){
        button(edit,"Flip slot "+slot,()=>{
          const data=[...(custom||"1001111000010110")];
          data[slot]=String(1-Number(data[slot]));
          custom=data.join("");start();seek(slot);
        });
      }
    }
    if(operands) {
      const d=fold(p,"Change operand bits");
      for(let j=0;j<2;j++) {
        const row=tools(d);
        bitButtons[j]=Array.from({length:operands[0][2]||4},(_,i)=>button(row,"",()=>{
          custom=(custom||operands[option]).slice();
          custom[j]^=1<<((custom[2]||4)-1-i);
          start();
        }));
      }
    }
    const caption=div(p,"lt-caption");
    const label=el(caption,"strong"),counter=el(caption,"span");
    const stage=div(p,"lt-stage");
    const slider=el(p,"input","lt-slider");
    slider.type="range";slider.min=0;slider.setAttribute("aria-label","Trace position");
    slider.oninput=()=>seek(+slider.value);
    const controls=tools(p);
    const previous=button(controls,"Back",()=>seek(index-1));
    const next=button(controls,"Next",()=>seek(index+1),"lt-primary");
    const play=button(controls,"Play",()=>timer?pause():run());
    const speed=select(controls,"Speed",["0.5×","1×","2×"],()=>{if(timer)run();},1);
    button(controls,"Reset",()=>{
      option=0;custom=null;
      if(preset)preset.selectedIndex=0;
      if(stream){stream.value=stream.defaultValue;stream.setCustomValidity("");}
      speed.selectedIndex=1;start();
    });
    if(key==="latch-vs-ff"||key==="reset-enable")button(controls,"Next rise",()=>seek([2,6,10,14].find(i=>i>index)??frames.length-1));
    if(key==="det-mealy")button(controls,"Next edge",()=>seek(index+2-index%2));
    if(key==="hazard")button(controls,"Next P change",()=>seek(index<1?1:index<5?5:frames.length-1));
    const feedback=el(p,"p","lt-note");
    const question=div(p,"lt-quiz");
    const details=fold(p,"Inspect the trace table");
    const scroll=div(details,"lt-scroll");
    scroll.tabIndex=0;scroll.setAttribute("role","region");scroll.setAttribute("aria-label","Trace table");
    let history;
    function start(){
      pause();frames=M.trace(key,option,custom);
      slider.max=frames.length-1;
      if(operands)bitButtons.forEach((row,j)=>row.forEach((b,i)=>{
        const value=bits((custom||operands[option])[j],row.length)[i];
        b.textContent=String.fromCharCode(65+j)+(row.length-1-i)+" · "+value;
        b.setAttribute("aria-pressed",value==="1");
      }));
      const fields=[...new Set(frames.flatMap(f=>Object.keys(f.values)))];
      scroll.replaceChildren();
      history=table(scroll,["Step",...fields],frames.map(f=>[f.label,...fields.map(k=>f.values[k]??"—")]));
      seek(0);
    }
    function pause(){
      clearInterval(timer);timer=null;play.textContent="Play";
    }
    function run(){
      pause();if(index===frames.length-1)seek(0);
      play.textContent="Pause";
      timer=setInterval(()=>{
        if(index<frames.length-1)seek(index+1,true);
        if(index===frames.length-1){pause();speak("End of trace. "+feedback.textContent);}
      },[3000,1500,750][speed.selectedIndex]);
    }
    function seek(i,auto=false,answer=""){
      if(!auto)pause();
      index=Math.max(0,Math.min(frames.length-1,i));
      const f=frames[index];stage.replaceChildren();
      label.textContent=f.label;counter.textContent=`${index+1} / ${frames.length}`;
      slider.value=index;slider.setAttribute("aria-valuetext",f.label);
      previous.disabled=index===0;next.disabled=index===frames.length-1;
      if(f.transfer)datapath(stage,f);
      else if(f.column){
        const c=f.column,math=div(stage,"lt-math");
        for(const [name,value] of [["Carry",c.carries.padStart(c.word.length+1,"·")],["A",c.a],[c.sub?"B′":"B",c.b],["Sum",c.word]]){
          const line=div(math);
          el(line,"span","",name);
          [...value].forEach((digit,k)=>el(line,"b",value.length-1-k===c.i?"lt-current":"",digit));
        }
      }else if(!operands&&!f.memory&&!fsm)waveform(stage,frames,index,seek);
      if(operands&&!f.column){
        const [a,b,w=4,sub=0]=custom||operands[option];
        const math=div(stage,"lt-math");
        for(const [name,value] of [["Carry","·".repeat(w)+sub],["A",bits(a,w)],[sub?"B′":"B",bits(sub?b^((1<<w)-1):b,w)],["Sum","·".repeat(w)]]){
          const line=div(math);
          el(line,"span","",name);
          [...value].forEach((digit,k)=>el(line,"b",value.length===k+1?"lt-current":"",digit));
        }
      }
      if(!f.transfer)flow(stage,f.path);
      if(f.memory){
        const grid=div(stage,"lt-memory");
        f.memory.forEach((v,k)=>{
          const cell=div(grid,k===f.address?"lt-current":"");
          el(cell,"small","","M["+k+"]");el(cell,"strong","",hex(v,1));
        });
      }
      if(fsm){
        if(key==="det-mealy"){
          waveform(stage,frames,index,seek);
          el(stage,"p","lt-help","Vertical guides mark sampling edges. Only settled hits count.");
        }
        const tape=div(stage,"lt-tape");
        const read=key==="det-mealy"?Math.ceil(index/2):index;
        [...(custom||stream.defaultValue)].forEach((v,k)=>el(tape,"span",k===read-1?"lt-current":k<read?"lt-read":"",v));
        if(f.transition){
          const tr=f.transition,links=div(stage,"lt-transitions");
          tr.table[tr.before].forEach((dest,value)=>{
            const active=tr.x===value;
            el(links,"span",active?"lt-current":"",`${tr.names[tr.before]}  ─${value}→  ${tr.names[dest]}${active?" ✓":""}`);
          });
        }
      }
      if(!f.transfer)facts(stage,f.values);
      feedback.textContent=answer+f.note;
      question.replaceChildren();
      const upcoming=frames[index+1],quiz=upcoming?.quiz;
      if(quiz){
        const inputs=Object.fromEntries(Object.entries(upcoming.values).filter(([k])=>
          ["CS′ WE′ OE′","Address","Drive","clk","CLR′","R","S","EN","D","x","P"].includes(k)));
        const prompt=[upcoming.label,summary(inputs),quiz[0]].filter(Boolean).join(" · ");
        el(question,"strong","",prompt);
        quiz[2].forEach(v=>button(question,v,()=>{
          seek(index+1,false,v===quiz[1]?"Correct. ":`You chose ${v}. The result is ${quiz[1]}. `);
          (question.querySelector("button")||play).focus({preventScroll:true});
        }));
      }
      question.hidden=!quiz;
      history.querySelector("[aria-current]")?.removeAttribute("aria-current");
      history.rows[index].setAttribute("aria-current","step");
      if(!auto)speak(f.label+". "+summary(f.values)+". "+feedback.textContent);
    }
    box.addEventListener("toggle",()=>{if(!box.open)pause();});
    box.addEventListener("focusout",e=>{if(!box.contains(e.relatedTarget))pause();});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
    start();
  }

  const panels={map:mapPanel,logic:logicPanel,trace:tracePanel,window:windowPanel};
  function init(doc){
    doc.querySelectorAll("details[data-lesson]").forEach(box=>{
      if(box.dataset.mounted)return;
      const render=panels[box.dataset.lesson];
      if(!render)return;
      try {
        render(box.querySelector(".lesson-body"),box.dataset.case,box);
        box.dataset.mounted="true";box.hidden=false;
      }catch(error){
        box.hidden=true;
        console.error("Could not start "+box.id,error);
      }
    });
  }
  window.ReaderTeaching={init};
})(window.TeachingModels);
