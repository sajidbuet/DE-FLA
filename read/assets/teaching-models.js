/* Pure models for the Student reader's public worked examples and figures.
   Trace indices address snapshots. Rendering and playback never change a model. */
(function (root) {
  "use strict";

  const range = n => Array.from({length:n}, (_,i) => i);
  const bits = (n, w) => n.toString(2).padStart(w, "0");
  const hex = (n, w=2) => n.toString(16).toUpperCase().padStart(w, "0");
  const signed = (n,w) => n >= 2**(w-1) ? n - 2**w : n;
  const gray = [0,1,3,2];

  // A cube in a 2- or 4-position Gray axis is precisely a cyclic rectangle.
  function mapCase(name, vars, ones, groups, minimum, optional=[], pos=false) {
    const rows = range(2**vars.length);
    const targets = rows.filter(i => !optional.includes(i) && ones.includes(i) !== pos);
    return {name, vars, ones, groups, minimum, optional, pos, targets, rows};
  }
  const abc = ["A","B","C"], pqrs = ["P","Q","R","S"];
  const bcd = ["B₃","B₂","B₁","B₀"], counter = ["Q₂","Q₁","Q₀"];
  const maps = {
    kmap3: [mapCase("SOP",abc,[0,2,3,4,5,6],[[0,2,4,6],[2,3],[4,5]],10)],
    essential: [mapCase("SOP",pqrs,[0,1,2,3,4,5,6,9,14,15],
      [[0,1,2,3],[0,1,4,5],[1,9],[14,15],[0,2,4,6]],23)],
    "two-solutions": [mapCase("SOP",pqrs,[1,4,5,8,9,12],[[1,5],[4,12],[8,9]],16)],
    pos: [
      mapCase("Group ones · SOP",pqrs,[0,1,2,5,8,9,10,11,13,15],[[0,2,8,10],[1,5,9,13],[9,11,13,15]],13),
      mapCase("Group zeros · POS",pqrs,[0,1,2,5,8,9,10,11,13,15],[[3,7],[4,6,12,14]],10,[],true)
    ],
    "dont-care": [
      mapCase("Invalid codes are 0",bcd,[2,3,5,7],[[2,3],[5,7]],11),
      mapCase("Invalid codes optional",bcd,[2,3,5,7],[[2,3,10,11],[5,7,13,15]],9,[10,11,12,13,14,15])
    ],
    "jk-equation": [mapCase("Q⁺",["J","K","Q"],[1,4,5,6],[[4,6],[1,5]],9)],
    "arb-seq": [
      mapCase("D₂",counter,[3,5,6],[[2,3,6,7],[5,7]],6,[2,7]),
      mapCase("D₁",counter,[1,5],[[1,5]],3,[2,7]),
      mapCase("D₀",counter,[0,1,3],[[0,1,2,3]],0,[2,7])
    ]
  };

  function group(m, cells) {
    const n = cells.length;
    if (!n) return {error:"Select at least one cell."};
    if (new Set(cells).size !== n || !cells.every(i=>m.rows.includes(i))) return {error:"Check cell numbers."};
    const forbidden = cells.find(i=>!m.targets.includes(i) && !m.optional.includes(i));
    if (forbidden !== undefined) return {error:`m${forbidden} is ${+m.pos}. Remove it or choose another group.`};
    if (!cells.some(i=>m.targets.includes(i))) return {error:"Include a required cell. Optional cells alone cover nothing."};
    if (n & (n-1)) return {error:`${n} cells. Make a rectangle of 1, 2, 4, 8 or 16 cells.`};
    const vary = cells.reduce((mask,i)=>mask | (i ^ cells[0]),0);
    const mask = (m.rows.length-1) ^ vary;
    const fixed = cells[0] & mask;
    const matches = i => (i & mask) === fixed;
    if (m.rows.filter(matches).length !== n) {
      return {error:n===2 ? (cells[0]>>2 !== cells[1]>>2 && cells[0]%4 !== cells[1]%4 ?
        "Diagonal pair. A pair must share a row or column and differ in one bit." :
        "These cells differ in more than one bit. Choose Gray neighbours, including across the edge.") :
        "Fill one complete rectangle. Its sides may cross an outside edge."};
    }
    const literals=[], reasons=[];
    m.vars.forEach((v,k)=>{
      const bit=1<<(m.vars.length-1-k);
      if (!(mask&bit)) reasons.push(v+" varies");
      else {
        const val=+(!!(bit&fixed));
        reasons.push(v+"="+val);
        literals.push(v+(val===+m.pos ? "′" : ""));
      }
    });
    const term = m.pos ? "("+literals.join(" + ")+")" : literals.join("");
    return {matches,term,reason:reasons.join(", "),cost:literals.length>1?literals.length+1:0};
  }

  function cover(m, groups) {
    const terms=groups.map(g=>group(m,g));
    const output=m.rows.map(i=>+(terms.some(t=>t.matches(i)) !== m.pos));
    const errors=m.rows.filter(i=>!m.optional.includes(i) && output[i]!==+m.ones.includes(i));
    const cost=terms.reduce((s,t)=>s+t.cost,terms.length>1?terms.length+1:0);
    return {terms,output,errors,cost,expression:terms.map(t=>t.term).join(m.pos?" · ":" + ")};
  }

  // Enumerate all implicants, then discard strict subsets to find prime owners.
  function primes(m) {
    const candidates=[];
    for (const mask of m.rows) for (const value of m.rows) {
      if ((value&mask)!==value) continue;
      const cells=m.rows.filter(i=>(i&mask)===value);
      if (!group(m,cells).error) candidates.push(cells);
    }
    return candidates.filter(g=>!candidates.some(h=>g.length<h.length && g.every(i=>h.includes(i))));
  }

  const logicInputs = {
    "read-circuit": [abc,6], "canonical-sop":[abc,2],
    "mux-tree":[["s₃","s₂","s₁","s₀"],11],
    "dec-tree":[["EN","a₅","a₄","a₃","a₂","a₁","a₀"],107],
    "two-outputs":[["C","B","A"],1], shannon:[["A","B","C","D"],3],
    "half-adders":[["A","B","Cin"],5], ventilation:[["o","c","w"],2,["Off","Low","High"]],
    "decode-2d":[[],0xA5C,range(8).map(i=>`${i+4} row bits`),3],
    "memory-map":[[],0xF000,["Partial decoding","Full decoding"]],
    "network-function":[["A","B","C","D"],3],
    "complex-gate":[["A","B","C","D","E"],0],
    "tg-tree":[["S₁","S₀"],0],
    "sap-conword":[[],0,["SUB · T6","ADD · T6","No operation"]]
  };
  const controlNames=["CP","EP","LM","CE","LI","EI","LA","EA","SU","EU","LB","LO"];
  const inverted=["LM","CE","LI","EI","LA","LB","LO"];
  function logic(key, n, mode=0) {
    const labels=logicInputs[key][0];
    const [a,b,c,d,e]=bits(n,labels.length).split("").map(Number);
    const result=(path,values,note,branches)=>({path,values,note,branches});
    switch(key) {
      case "read-circuit": {
        const p=a&b, q=(1-b)&(1-c);
        return result(["ABC "+bits(n,3),`AB=${p}  B′C′=${q}`,"F = "+(p|q)],
          {"B′":1-b,"C′":1-c,AB:p,"B′C′":q},p?"AB drives the OR high.":q?"B′C′ drives the OR high.":"Both AND outputs are low.");
      }
      case "canonical-sop":
        return result(["A B = "+bits(n>>1,2),`m${n&6}, m${n|1}`,"F = "+(a^b)],
          {"A′B":(1-a)&b,"AB′":a&(1-b),"Other C":a^b},"The two rows differ only in C. The common product drops C.");
      case "mux-tree": {
        const k=n&3, bank=n>>2;
        return result(["Offset "+k,"Bank "+bank,"y = d"+n],
          Object.fromEntries(range(4).map(i=>["m"+i,"d"+(4*i+k)])),
          `s₁s₀ taps position ${k} in every bank. s₃s₂ selects m${bank}. 4 × ${bank} + ${k} = ${n}.`);
      }
      case "dec-tree": {
        const addr=n&63, bank=addr>>3, line=addr&7;
        return result([a?"EN = 1":"EN = 0",a?"Bank "+bank:"Disabled",a?"y"+addr+" = 1":"All low"],
          {"High bits":bits(bank,3),"Low bits":bits(line,3),"Active lines":a},
          a?`Active-high decoder. Bank ${bank}, line ${line} selects output ${addr}.`:"Enable is low. No leaf decoder is selected.");
      }
      case "two-outputs": {
        const p=+[1,4,6].includes(n),q=+![4,6].includes(n);
        return result(["CBA "+bits(n,3),"m"+n,`F₁F₂ = ${p}${q}`],{"F₁":p,"F₂":q},n===1?"Both OR gates receive m1.":"C is the most significant input.");
      }
      case "shannon": {
        const f=d?c:a^b, tap=["0","D","D′","1","D′","1","0","D"][n>>1];
        return result(["ABCD "+bits(n,4),"Tap "+(n>>1)+" = "+tap,"F = "+f],
          {"On D":d?"C":"A ⊕ B","On A":a?"D′B′ + DC":"D′B + DC","8:1 input":tap},
          `All three paths give ${f}. The three costs are 12, 27 and 49 respectively.`);
      }
      case "half-adders": {
        const s=a^b, c1=a&b,c2=s&c;
        return result(["A ⊕ B = "+s,`${s} + ${c}`,"S = "+(s^c)],{"C₁":c1,"C₂":c2,Cout:c1|c2},
          "C₁ needs A=B=1. That forces A ⊕ B low, so C₂ cannot also be high. OR and XOR agree.");
      }
      case "ventilation": {
        const states=["Off","Low","High"];
        const arcs=[[a,b,1-a],[b,1-a,c,a&&!c],[1-b,1-a]][mode];
        const dest=[[1,1,0],[2,0,0,1],[1,0]][mode];
        const active=dest.filter((_,i)=>arcs[i]).map(i=>states[i]);
        const want=b?2:a&&!c?1:0, next=mode+Math.sign(want-mode);
        return result([states[mode],bits(n,3),states[next]],{"Original arcs":active.length,"Original targets":active.join(", ")||"None","Repaired":states[next]},
          "Air quality has priority. The repaired controller moves at most one speed per tick.");
      }
      case "decode-2d": {
        const r=4+mode, cols=2**(12-r);
        return result(["0x"+hex(n,3),"Row "+Math.floor(n/cols),"Word "+n%cols],
          {"Address":bits(n,12).slice(0,r)+" · "+bits(n,12).slice(r),"Array":`${2**r} × ${8*cols}`,"Decoder lines":2**r+cols},
          `${Math.floor(n/cols)} × ${cols} + ${n%cols} = ${n}. Each word is eight bits wide.`);
      }
      case "memory-map": {
        const block=n>>13, io=block===7 && (!mode || (n&0xFFFE)===0xF000);
        const dev=io?(n&1?"Input":"Output"):({0:"ROM",4:"RAM 1",5:"RAM 2"})[block]||"Unused";
        return result(["0x"+hex(n,4),"Block "+block,dev],{"a[15:13]":bits(block,3),"a[0]":n&1,"Addresses per port":mode?1:4096},
          mode?"Only F000 and F001 select the two ports.":"Block 7 ignores a[12:1]. E000 and F000 select the same register.");
      }
      case "network-function":
      case "complex-gate": {
        const first=key==="network-function";
        const down=first?["ACD","BCD"]:["AB","CD","CE"];
        const up=first?["AB","C","D"]:["AC","BC","ADE","BDE"];
        const paths=(routes,on)=>routes.map(route=>({route,closed:[...route].every(x=>+bits(n,labels.length)[labels.indexOf(x)]===on)}));
        const branches=[paths(up,0),paths(down,1)];
        const [hi,lo]=branches.map(set=>set.some(p=>p.closed));
        const fn=first?"F":"G";
        return result([hi?"VDD":"Ground",hi?"Pull-up":"Pull-down",fn+" = "+(+hi)],
          {"Pull-up":hi?"Connected":"Open","Pull-down":lo?"Connected":"Open"},
          (first?"Pull-down = (A + B)CD. ":"Pull-down = AB + C(D + E). ")+"Closed paths are solid. The output inverts the pull-down function.",branches);
      }
      case "tg-tree":
        return result([`D${b} and D${2+b}`,a?"Lower pair":"Upper pair","Y = D"+n],{"First select":b,"Second select":a},
          "Two transmission gates close at level one. Only one of their outputs connects to Y.");
      case "sap-conword": {
        const names=[["EU","SU","LA"],["EU","LA"],[]][mode];
        const word=controlNames.map(v=>+(names.includes(v)!==inverted.includes(v))).join("");
        return result([names.join(" ")||"None","12 bits",hex(parseInt(word,2),3)+" hex"],
          Object.fromEntries(controlNames.map((v,i)=>[v+(inverted.includes(v)?" (low)":""),word[i]])),
          "Historical polarity · "+word.match(/.{4}/g).join(" ")+" · A low-active control is asserted by 0.");
      }
      default: throw Error(key);
    }
  }

  function timing(path, period, delay) {
    const earliest=40+(path?10+delay:350), latest=90+(path?10+delay:1600);
    return {earliest,latest,setup:period-55-latest,hold:earliest-65,required:latest+55};
  }

  // Frames describe public observations or explicitly labelled teaching steps.
  // Only marked tracks are drawn as signals. Every value is also available as text.
  function frame(label, values, note, path=[], quiz=null) {
    return {label,values,note,path,quiz};
  }
  const binary = (question,answer)=>[question,String(answer),["0","1"]];
  const choose = (question,answer,options)=>[question,String(answer),options];
  const arithmetic={
    "column-trace":[[155,118,8,0]],
    subtraction:[[94,37,8,1],[37,94,8,1]],
    "carry-overflow":[[3,4],[6,5],[12,6],[10,13]],
    "sub-cases":[[5,3,4,1],[3,5,4,1],[6,12,4,1],[9,6,4,1]],
    compare:[[148,58,8,1]]
  };

  function add(a,b,w=4,sub=0) {
    const right=b^(sub?(1<<w)-1:0);
    let carry=sub, out=0;
    return range(w).map(i=>{
      const x=a>>i&1,y=right>>i&1,cin=carry,total=x+y+cin;
      carry=total>>1;
      out|=(total&1)<<i;
      return {i,x,y,cin,sum:total&1,carry,out,v:cin^carry};
    });
  }

  function columns([a,b,w=4,sub=0]) {
    const steps=add(a,b,w,sub);
    const inputs={A:bits(a,w),B:bits(b,w)};
    const frames=steps.map(({i,x,y,cin,sum,carry,out,v})=>{
      const word="·".repeat(w-i-1)+bits(out,i+1);
      const values={...inputs,Stored:word,["c"+(i+1)]:carry};
      let note=`Column ${i} adds ${x} + ${y} + ${cin}. Write ${sum} and pass ${carry} to c${i+1}.`;
      if (i===w-1) {
        const sa=signed(a,w), sb=signed(b,w);
        Object.assign(values,{C:carry,V:v,N:out>>(w-1),Z:+(out===0)});
        note+=` Unsigned ${a} ${sub?"−":"+"} ${b} = ${sub?a-b:a+b}. Stored ${out}. Signed ${sa} ${sub?"−":"+"} (${sb}) = ${sub?sa-sb:sa+sb}. ${v?"Signed overflow.":"Signed value fits."} V = c${w-1} ⊕ c${w}.`;
        if (sub) note+=` C = ${carry} means ${carry?"no borrow":"borrow"}. Signed less = N ⊕ V = ${+(sa<sb)}, unsigned less = ${+(a<b)}.`;
      }
      const f=frame("Bit "+i,values,note,[`${x} + ${y} + ${cin}`,"Sum "+sum,`c${i+1} = ${carry}`],
        i===w-1?choose("Final C and V?",String(carry)+v,["00","01","10","11"]):binary("Carry out of bit "+i+"?",carry));
      f.column={a:bits(a,w),b:bits(b^(sub?(1<<w)-1:0),w),sub,i,word,
        carries:steps.slice(0,i+1).map(s=>s.carry).reverse().join("")+sub};
      return f;
    });
    return [frame("Start",{...inputs,c0:sub},sub?"Subtract by inverting B and setting c0 to 1.":"Start at bit 0 on the right. These are logical steps, not elapsed time."),...frames];
  }

  function storage(key, stimulus) {
    const clk="0011001100110011",en="0011110000111100";
    let latch="X",q=key==="reset-enable"?0:"X";
    return range(16).map(i=>{
      const edge=i>0 && clk[i-1]==="0" && clk[i]==="1";
      if (key==="reset-enable") {
        const clear=+"1110011111111111"[i], reset=+"0000000011100000"[i],enable=+"1111111011101001"[i],d=+"1111111011101111"[i];
        if (!clear) q=0;
        else if (edge) q=reset?0:enable?d:q;
        return frame("Slot "+i,{clk:+clk[i],"CLR′":clear,R:reset,EN:enable,D:d,Q:q},
          !clear?"Asynchronous clear acts immediately.":!edge?"No rising edge. Hold.":reset?"Reset overrides enable.":enable?"Load D.":"Enable is low. Hold.",[],binary("Next Q?",q));
      }
      const both=key==="latch-vs-ff",gate=+(both?clk:en)[i], data=stimulus||(both?"1001111000010110":"1110011001110001");
      if (gate) latch=+data[i];
      if (edge) q=+data[i-1];
      const values={[both?"clk":"EN"]:gate,D:+data[i],Latch:latch};
      if (both) values.FF=q;
      const note=(gate?"Transparent. The latch follows D.":"Opaque. The latch holds.")+
        (both?(edge?" Rising edge. The flip-flop samples "+q+".":" No rising edge. The flip-flop holds."):"");
      return frame("Slot "+i,values,note,[],i<2?null:both?choose("Latch and flip-flop?",String(latch)+q,["00","01","10","11"]):binary("Next Q?",latch));
    });
  }

  function registers(key) {
    let q=0;
    if(key==="sr-trace") {
      let oldBoth=false;
      return range(10).map(i=>{
        const s=+"1000111000"[i],r=+"0010101001"[i];
        q=r?0:s?1:oldBoth?"X":q;
        oldBoth=!!(s&&r);
        return frame("Interval "+(i+1),{S:s,R:r,Q:q,"Q′":oldBoth?0:q==="X"?"X":1-q},
          oldBoth?"Both outputs are forced low.":q==="X"?"Simultaneous release leaves the result unknown.":r?"Reset.":s?"Set.":"Both inputs low. Hold.",[],
          choose("Next Q?",q,["0","1","X"]));
      });
    }
    if(key==="ldreg-trace" || key==="ushreg-trace") {
      const load=key==="ldreg-trace";
      return range(8).map(i=>{
        const old=q,clr=+"00010010"[i],en=+"10110101"[i];
        const mode=load?(clr?"clear":en?"load":"hold"):["11","01","10","00","01","11","10","01"][i];
        const d=load?[5,12,9,7,3,14,10,6][i]:[11,0,0,0,0,6,0,0][i];
        const serial=+[2,4,7].includes(i);
        let action="Hold";
        if (mode==="clear") { q=0; action="Clear overrides enable"; }
        if (mode==="load" || mode==="11") { q=d; action="Parallel load"; }
        if (mode==="01") { q=(q>>1)|(serial<<3); action="Right shift, insert "+serial+" at bit 3"; }
        if (mode==="10") { q=((q<<1)|serial)&15; action="Left shift, insert "+serial+" at bit 0"; }
        return frame("Edge "+(i+1),load?{clr,en,D:bits(d,4),Q:bits(q,4)}:{Mode:mode,Input:mode==="11"?bits(d,4):mode==="00"?"—":serial,Q:bits(q,4)},
          action+".",[bits(old,4),mode,bits(q,4)]);
      });
    }
    if(key==="frame") return range(10).map(i=>{
      const line=i===0?0:i===9?1:0x96>>(i-1)&1;
      const data=i>0&&i<9;
      if(data) q=(q>>1)|(line<<7);
      return frame("Period "+(i+1),{Line:line,Role:data?"d"+(i-1):i?"Stop":"Start",SIPO:bits(q,8)},
        data?`Data bit ${i-1} enters at bit 7. Receiver now holds ${hex(q)} hex.`:"Framing bit. Do not shift it into the receiver.");
    });
    if(key==="tick-vs-div") return range(9).map(i=>frame("Edge "+i,{Count:bits(i%4,2),Tick:+(i%4===3),"q₁":(i>>1)&1},
      "A tick enables one cycle in four. The high count bit stays high for two cycles."));
    return range(11).map(i=>{
      const old=q, incoming=1-(q&1);
      if(i) q=(q>>1)|(incoming<<4);
      return frame("Step "+i,{Q:bits(q,5),"Step output":i%10},i?"Invert the previous low bit and insert it at the left.":"Start cleared. Advance one enabled edge.",
        [bits(old,5),i?"Insert "+incoming:"Reset",bits(q,5)]);
    });
  }

  function detector(stream, mooreOnly=false, simple=false) {
    const names="ABCDE", prefixes=simple?["—","1","100","10"]:["—","1","10","101","1011"];
    const table=simple?[[0,1],[3,1],[0,1],[2,1]]:[[0,1],[2,1],[0,3],[2,4],[2,1]];
    let m=0,q=0,hits=0;
    const state=i=>simple?bits(i,2):names[i];
    const fields=(x,z)=>simple?{x,State:state(m),z:+(m===2)}:
      {x,Moore:state(m),"z Moore":+(m===4),...mooreOnly?{}:{Mealy:state(q),"z Mealy":z},Hits:hits};
    const frames=[frame("Reset",fields(0,0),"No prefix has been matched yet.")];
    stream.split("").forEach((s,i)=>{
      const x=+s, before=m, prev=q, next=table[m][x], z=+(q===3&&x===1);
      const k=i+1, arrival=5+10*i+(k===17?5:2);
      if(!simple&&!mooreOnly) {
        frames.push(frame(`Bit ${k} · ${arrival} ns`,fields(x,z),
          `Input settled. Mealy reads x before edge ${k}. ${z?"The completing arc is high.":"No completing arc."}`,
          [state(q),"x = "+x,state([[0,1],[2,1],[0,3],[2,1]][q][x])],binary("Settled Mealy output?",z)));
      }
      m=next;
      q=[[0,1],[2,1],[0,3],[2,1]][q][x];
      const match=m===(simple?2:4);
      if (match) hits++;
      const pulse=+(q===3&&x===1);
      const note=`Read ${stream.slice(0,k)}. Retained prefix ${prefixes[m]}. `+
        (match?"Match registered. ":"")+
        (mooreOnly||simple?"":`Mealy ${state(prev)} → ${state(q)}. `+(pulse?`Old x is still high for ${k===16?5:2} ns. Wait for the next input before counting another hit.`:""));
      const f=frame(simple||mooreOnly?"Edge "+k:`Edge ${k} · ${5+10*k} ns`,fields(x,pulse),note,
        [state(before),"x = "+x,state(m)],binary("Registered hit?",+match));
      f.transition={before,m,x,table,names:table.map((_,j)=>state(j))};
      frames.push(f);
    });
    return frames;
  }

  function busTrace() {
    const mem=[5,12,0,9,3,15,6,10];
    const rows=[["010",3],["001",3,4],["100",6,11],["011",5],["001",0,3],["010",3],["010",6]];
    return rows.flatMap(([pins,a,drive],i)=>{
      const read=pins==="010",write=pins.startsWith("00");
      const owner=read?"Memory":drive===undefined?"None":"Controller";
      const value=read?mem[a]:drive;
      const val=value===undefined?"Z":hex(value,1);
      const fields={"CS′ WE′ OE′":pins,Address:a,Drive:drive===undefined?"—":hex(drive,1),Owner:owner,Bus:val};
      const cmd=frame(`${i+1} · Drive`,fields,read?"Selected for reading.":write?"Write pending. Memory has not changed.":pins[0]==="1"?"Deselected. A low WE′ cannot write.":"Nobody drives the bus. Z means released.",
        [owner,"Bus "+val,write?"M["+a+"]":"No write"],choose("Who drives?",owner,["Memory","Controller","None"]));
      cmd.memory=mem.slice(); cmd.address=a;
      if(write) mem[a]=drive;
      const done=frame(`${i+1} · Complete`,fields,write?`M[${a}] now holds ${val}.`:"No location changes.",cmd.path);
      done.memory=mem.slice(); done.address=a; done.write=write;
      return [cmd,done];
    });
  }

  function sap(addition) {
    const reg={PC:1,MAR:addition?5:8,IR:addition?5:8,A:addition?45:20,B:0,OUT:0};
    const mem=addition?{1:0x16,6:19}:{1:0x29,9:33};
    const steps=[
      ["PC","MAR","EP LM",()=>reg.PC],
      ["None","PC","CP",()=>null],
      ["Memory","IR","CE LI",()=>mem[reg.MAR]],
      ["IR","MAR","EI LM",()=>reg.IR&15],
      ["Memory","B","CE LB",()=>mem[reg.MAR]],
      ["ALU","A",addition?"EU LA":"EU SU LA",()=>(reg.A+(addition?reg.B:-reg.B))&255]
    ];
    return steps.flatMap(([driver,dest,signals,get],i)=>{
      const value=get(),word=value===null?"—":hex(value);
      const fields=()=>Object.fromEntries(Object.entries(reg).map(([k,v])=>[k,hex(v,k==="PC"||k==="MAR"?1:2)]));
      const before=fields();
      const path=[driver,value===null?"No W load":"W = "+word,dest];
      const start=frame(`T${i+1} · Drive`,before,signals+" asserted. "+(i===1?"PC will increment internally. The idle mux outputs 00.":`${dest} still holds ${before[dest]} until the edge.`),path,
        choose("Bus source?",driver,["PC","None","Memory","IR","ALU"]));
      reg[dest]=value===null?reg.PC+1:value;
      const after=fields();
      const end=frame(`T${i+1} · Edge`,after,`${dest} loads ${after[dest]} hex. `+
        (i===5?(addition?"2D + 13 = 40.":"14 + DE + 1 = F3, or −13. OUT is unchanged."):i===2?"Decoding takes no extra state.":""),path,
        choose("Which register changes?",dest,["PC","MAR","IR","A","B"]));
      for (const f of [start,end]) f.transfer={driver,dest,word,signals,edge:f===end};
      return [start,end];
    });
  }

  function trace(key, option=0, custom) {
    if(arithmetic[key]) return columns(custom||arithmetic[key][option]);
    switch(key) {
      case "gray-motivation": return [3,7,5,4].map((n,i)=>frame(["Before","First change","Second change","Settled"][i],
        {Binary:bits(n,3),Position:n,Gray:i?"110":"010","Gray position":i?4:3},
        "One possible order, with no time scale. Gray changes a single bit, so only 3 or 4 can appear."));
      case "hazard": return [5,10,11,12,13,20,21,22].map(t=>{
        const p=+(t<10||t>=20),t4=+(t<11||t>=21),t5=+(t>=12&&t<22);
        return frame(t+" ns",{P:p,"PQR":t4,"P′S′":t5,"QRS′":1,Minimum:+(t!==12),Covered:1},
          t===11?"Both paths are low. The final OR takes another nanosecond.":t===12?"The minimum output dips until 13 ns. The consensus term holds the covered output high.":
          "Q = R = 1 and S = 0. Model delay 1 ns per gate. Internal terms are inferred from the gate delays.",[],binary("Minimum output?",+(t!==12)));
      });
      case "latch": return [frame("100",{Incomplete:3,Default:3},"An error sets both status outputs to 3."),
        frame("000",{Incomplete:3,Default:0},"The missing branch holds the old value. The default assigns zero.")];
      case "ripple": return range(9).map(i=>frame((30+2*i)+" units",
        Object.fromEntries(range(9).map(j=>["c"+j,+(j<=i)])),
        `FF + 00 hex, propagates already stable. c${i} rises at ${30+2*i}. `+(i===8?"The stored sum settles at 00.":"The next carry follows two units later.")));
      case "d-latch-trace": case "latch-vs-ff": case "reset-enable": return storage(key,custom);
      case "sr-trace": case "ldreg-trace": case "ushreg-trace": case "frame": case "johnson5": case "tick-vs-div": return registers(key);
      case "sync2-blocking": {
        const frames=[frame("Reset",{"<= s1":0,"<= y":0,"= s1":0,"= y":0},"Both stages clear. Trial samples 1 and 0 arrive away from the rising edge.")];
        let s=0,y=0;
        [1,0].forEach((a,i)=>{
          const fields=(s1,out,b1,b2)=>({"<= s1":s1,"<= y":out,"= s1":b1,"= y":b2});
          const make=(step,v,note)=>frames.push(frame(`Edge ${i+1} · ${step}`,v,note,["a = "+a,"s1","y"]));
          make("Read a",fields(s,y,a,s),`Nonblocking queues s1 ← ${a}. Blocking updates s1 immediately.`);
          make("Read s1",fields(s,y,a,a),`Nonblocking queues y ← old s1 (${s}). Blocking reads ${a}.`);
          y=s; s=a;
          make("Commit",fields(s,y,a,a),"Both scheduled values commit together. These phases share one simulation instant.");
        });
        return frames;
      }
      case "ripple-transient": return [7,6,4,0,8].map((n,i)=>{
        const delay=option?2:3,t=(option?150:0)+delay*i;
        return frame(t+" ns",{Ripple:bits(n,4),Sync:bits(i?8:7),Decoder:n,Zero:+(n===0)},
          i>0&&i<4?`False decode of ${n} for ${delay} ns with an ideal decoder. The falling bit clocks the next stage.`:i?"Settled at eight.":"All four stages start at 0111. Equal stage delays are assumed.",
          [bits(n,4),"Decode","y"+n],choose("Ripple count?",n,["7","6","4","0","8"]));
      });
      case "fsm-analysis": return detector(custom||"100",false,true);
      case "det-moore": case "det-mealy": return detector(custom||"010110010110110100",key==="det-moore");
      case "bus-trace": return busTrace();
      case "read-styles": {
        const mem=Array(16).fill(0);
        let rr=0;
        return [[2,90],[9,195],[2],[9],[9,119],[9],[2]].flatMap(([addr,data],i)=>{
          const desc=data===undefined?"Read":"Write "+hex(data);
          const make=phase=>frame(`${i+1} · ${phase}`,{Address:addr,Operation:desc,Combinational:hex(mem[addr]),Registered:hex(rr)},
            "Hex data. The registered read samples the old word. The combinational read follows the addressed cell.");
          const old=make("Before");
          rr=mem[addr]; if(data!==undefined) mem[addr]=data;
          return [old,make("After")];
        });
      }
      case "sap-mem": {
        let ar=0,x=13,m9=46;
        return ["X","RAM","X","RAM","None"].flatMap((driver,i)=>{
          const addr=i===2||i===3?9:ar;
          const value=driver==="X"?x:driver==="RAM"?(addr===9?m9:97):null;
          const dest=["AR","X","M[9]","Read","Idle"][i];
          const word=value===null?"Z":hex(value);
          const make=phase=>frame(`${i+1} · ${phase}`,{Address:hex(addr,1),Bus:word,AR:hex(ar,1),X:hex(x),"M[9]":hex(m9)},
            ["Load the low nibble into AR.","Read M[D] into X.","Write X at pointer 9.","Read the copy.","Released bus. Do not sample."][i],
            [driver,word,dest]);
          const start=make("Drive");
          if(i===0) ar=value&15;
          if(i===1) x=value;
          if(i===2) m9=value;
          return [start,make("Edge")];
        });
      }
      case "sap-add": case "sap-sub": return sap(key==="sap-add");
      default: throw Error(key);
    }
  }

  const api={bits,hex,gray,maps,group,cover,primes,logicInputs,logic,arithmetic,add,trace,timing};
  if (typeof module==="object" && module.exports) module.exports=api;
  else root.TeachingModels=api;
})(this);
