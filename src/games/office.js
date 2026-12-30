/* Short office challenges. The shared clock drives both animations and round changes. */
(function (OM) {
  const keys = [1,2,3,4,5,6,7,8,9];
  const button = (key, label) => `<button data-key="${key}">${label}</button>`;
  const games = {
    cc: {
      special:true, title:'覆晒全公司？', blurb:'揀啱收件人，唔好亂撳 Reply All',
      body:'睇清楚指示，撳需要收到電郵嘅人，再撳「寄出」。再撳同一個名可以取消。寄錯扣兩秒。數字鍵揀人，空白鍵寄出。',
      win:'冇人收到你張糧單。', lose:'人事部想同你傾兩句。', target:5, duration:36,
      round(el,d,n) {
        const people = OM.g.shuffle(['May','肥強','Jason','阿 Ling','黃生','HR']).slice(0,4+d);
        const order = OM.g.shuffle([...people]);
        const except = (n+d)%2 === 1;
        const names = order.slice(0,1+Math.min(2,Math.floor((n+d)/2)));
        const wanted = people.filter(p=>names.includes(p)!==except);
        el.innerHTML = `<div class="dispatch"><small>草稿　／　${['退款明細','內部評語','OT 申請','客戶投訴','加薪名單'][n]}</small>
          <p>${except?'除咗':'淨係寄畀'}<b>${names.join('、')}</b>${except?'，其他人都要收。':'。'}</p></div>
          <div class="addresses">${people.map((p,i)=>button(i+1,`<small>${i+1}</small> ${p}`)).join('')}</div>${button(' ','寄出　↗')}`;
        const picked = new Set();
        return {input(k,b) {
          if (k===' ') return picked.size===wanted.length && wanted.every(p=>picked.has(p));
          const p=people[k-1];
          if (picked.has(p)) picked.delete(p); else picked.add(p);
          b.setAttribute('aria-pressed',picked.has(p));
        }};
      },
    },
    receipts: {
      special:true, title:'單據大兜亂', blurb:'揭開單據，搵返成對嘅正副本',
      body:'每次揭兩張，配對相同編號。配錯會反轉，記住位置再試。直接撳或用數字鍵。清晒一版計一次。',
      win:'會計部終於肯過數。', lose:'仲爭半疊單！', target:3, duration:50,
      round(el,d) {
        const ids=OM.g.shuffle(['A17','B28','C39','D45','E51','F60']).slice(0,2+d);
        const cards=OM.g.shuffle([...ids,...ids]);
        el.innerHTML='<div class="receipts-grid">'+cards.map((v,i)=>button(i+1,i+1)).join('')+'</div>';
        let first=null, second=null, now=0, hide=0, left=ids.length;
        return {
          tick(t) {
            now=t;
            if (second && t>=hide) {
              for (const b of [first,second]) { b.textContent=b.dataset.key; b.disabled=false; }
              first=second=null;
            }
          },
          input(k,b) {
            if (second) return;
            b.disabled=true; b.textContent=cards[k-1];
            if (!first) { first=b; return; }
            if (first.textContent===b.textContent) {
              b.className=first.className='matched'; first=null;
              if (!--left) return true;
            } else { second=b; hide=now+.58; }
          },
        };
      },
    },
    liftload: {
      special:true, title:'貨𨋢超重', blurb:'揀啱幾箱，啱啱好用盡載重',
      body:'撳紙箱上落貨，剩餘載重啱啱好去到零就開𨋢。超重扣兩秒，最後一箱會退返出嚟。可以用數字鍵。',
      win:'趕得切截單！', lose:'架𨋢又上咗頂樓。', target:5, duration:38,
      round(el,d) {
        const weights=OM.g.shuffle(Array.from({length:10+d*4},(_,i)=>i+2)).slice(0,4+d);
        let room=OM.g.shuffle([...weights]).slice(0,2+d).reduce((a,b)=>a+b);
        el.innerHTML=`<div class="floor">▼　仲載到 <b>${room}</b> kg</div>
          <div class="cargo">${weights.map((w,i)=>button(i+1,`<small>${i+1}</small>↑<br>${w} kg`)).join('')}</div>`;
        return {input(k,b) {
          const on=b.getAttribute('aria-pressed')==='true';
          const delta=weights[k-1]*(on?-1:1);
          if(delta>room) return false;
          room-=delta; b.setAttribute('aria-pressed',!on);
          el.querySelector('.floor b').textContent=room;
          if(!room) return true;
        }};
      },
    },
    mic: {
      special:true, title:'咪高峰未熄！', blurb:'輪到你就開咪，講八卦即刻靜音',
      body:'視像會議每句都有倒數。每句都要揀開咪（1）或靜音（2）。條線行完嗰刻，匯報要開咪，私下講嘢要靜音。錯一次扣兩秒。',
      win:'客人淨係聽到好消息。', lose:'「我哋聽到晒喎。」', target:8, duration:28,
      round(el,d,n) {
        const talk=Math.random()<.5;
        const line=OM.g.pick(talk?['退款今日過數。','我哋已經核對過。','大家睇第三頁。','多謝你提我哋。']:['黃生又扮斷線。','幫我叫凍檸茶。','佢仲講緊呀？','我想放工呀！']);
        const limit=[2.45,2.0,1.6][d]-n*.03;
        el.innerHTML=`<div class="call"><small>●　LIVE　／　客戶視像會議</small>
          <div>${OM.pixel.bust('me')}</div><b>${talk?'向客戶匯報':'同隔籬講'} · ${talk?'開咪':'靜音'}</b>
          <p>「${line}」</p><i></i></div><div class="addresses">${button(1,'1　開咪')}${button(2,'2　靜音')}</div>`;
        const meter=el.querySelector('i');
        let live=null;
        return {input(k,b){
          live=k==='1';
          el.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',btn===b));
        }, tick(t){
          meter.style.width=Math.min(100,t/limit*100)+'%';
          if(t>=limit) return live===talk;
        }};
      },
    },

    printer: {
      title: '影印機又卡紙', blurb: '睇準時機，一嘢抽走張紙',
      body: '紅線入到綠色範圍先撳「抽紙」或空白鍵。抽早咗會撕爛張紙，扣兩秒。',
      win: '救返疊報告！', lose: '叫師傅上嚟啦……', target: 8, duration: 22,
      round(el, d, n) {
        const width = [32,25,19][d] - n * .5;
        const centre = OM.g.rand(23,77);
        el.innerHTML = `<div class="copier"><div>HK • 1755　<span>紙張堵塞</span></div>
          <article><b>內部通告</b><hr><hr><hr>請節約用紙</article></div>
          <div class="rail"><i style="left:${centre-width/2}%;width:${width}%"></i><b></b></div>
          ${button(' ', '抽紙　␣')}`;
        const line = el.querySelector('.rail b');
        let x = 0;
        return {
          tick(t) {
            x = 50 - 50 * Math.cos(t * (2.2 + d * .55 + n * .1));
            line.style.left = x + '%';
          },
          input() { return Math.abs(x - centre) <= width/2; },
        };
      },
    },
    phone: {
      title: '駁線去邊度', blurb: '記低分機號碼，幫客人駁線',
      body: '記住螢幕閃出嘅分機號碼，等號碼消失再用數字鍵輸入。撳錯扣兩秒，再睇一次。',
      win: '一次過駁通！', lose: '客人已經收咗線。', target: 5, duration: 32,
      round(el, d, n) {
        const dept = ['會計部','人事部','維修部','市場部','黃經理'][n];
        const number = Array.from({length: 3+d+(n>=3?1:0)}, () => OM.g.pick(keys)).join('');
        el.innerHTML = `<div class="switchboard"><small>來電 → ${dept}</small><strong>${number}</strong></div>
          <div class="nine">${keys.map(k => button(k,k)).join('')}</div>`;
        const screen = el.querySelector('strong');
        const pads = el.querySelectorAll('button');
        let pos = 0, reveal = true, until = 1.6, now = 0;
        function show() {
          screen.textContent = reveal ? number : number.slice(0,pos) + '·'.repeat(number.length-pos);
          pads.forEach(b => b.disabled = reveal);
        }
        show();
        return {
          tick(t) { now = t; if (reveal && t >= until) { reveal = false; show(); } },
          input(k) {
            if (number[pos] !== k) { pos = 0; reveal = true; until = now + 1.6; show(); return false; }
            pos++; show();
            if (pos === number.length) return true;
          },
        };
      },
    },
    diary: {
      title: '黃生撞晒期', blurb: '由朝到晚，排好今日行程',
      body: '由最早到最晏，順序撳晒啲預約。可以撳卡片左邊對應嘅數字鍵。排錯扣兩秒。',
      win: '終於有時間食飯！', lose: '朝早九點開噚日個會？', target: 5, duration: 35,
      round(el, d) {
        const slots = OM.g.shuffle(Array.from({length: 40}, (_,i) => 32+i)).slice(0,4+d);
        const names = OM.g.shuffle(['見客','面試','聽簡報','睇舖','開會','傾預算','試餅','簽約']);
        const order = [...slots].sort((a,b)=>a-b);
        if (slots.every((v,i)=>v===order[i])) slots.reverse();
        el.innerHTML = '<div class="agenda">' + slots.map((v,i) => button(i+1,
          `<small>${i+1}</small>${names[i]}<b>${String(v>>2).padStart(2,'0')}:${['00','15','30','45'][v%4]}</b>`)).join('') + '</div>';
        let pos = 0;
        return { input(k,b) {
          if (slots[k-1] !== order[pos]) return false;
          b.disabled = true; b.querySelector('small').textContent = '✓';
          if (++pos === order.length) return true;
        }};
      },
    },
    server: {
      title: '救救個 Server', blurb: '一撳郁幾盞，熄晒啲警報燈',
      body: '撳一格，自己同上下左右嘅燈都會反轉。熄晒黃色燈就過關。撳多次同一格可以還原。用數字鍵 1–9 或直接撳。',
      win: '全公司上得返網！', lose: 'IT 話試吓熄機再開。', target: 4, duration: 40,
      round(el,d,n) {
        const lit = new Set();
        function flip(k) {
          for (const i of keys) {
            const distance = Math.abs((i-1)%3-(k-1)%3) + Math.abs(Math.floor((i-1)/3)-Math.floor((k-1)/3));
            if (distance <= 1) { if (lit.has(i)) lit.delete(i); else lit.add(i); }
          }
        }
        // Scramble a solved board with reversible moves.
        OM.g.shuffle([...keys]).slice(0, 1+d+(n>=2?1:0)).forEach(flip);
        el.innerHTML = '<div class="nine rack">' + keys.map(k=>button(k,'')).join('') + '</div>';
        const pads = el.querySelectorAll('button');
        function draw() {
          pads.forEach((b,i) => {
            b.setAttribute('aria-pressed',lit.has(i+1));
            b.textContent = (i+1) + (lit.has(i+1) ? ' ●' : ' ○');
          });
        }
        draw();
        return { input(k) { flip(+k); draw(); if (!lit.size) return true; } };
      },
    },
  };

  OM.officeGames = games;
  for (const [id, spec] of Object.entries(games)) {
    OM.games[id] = { start(host, params, done) {
      const duration = params.duration || spec.duration, diff = Math.min(2,params.diff ?? 1);
      const state = OM.debug[id] = { t:0, score:0, wrong:0 };
      host.innerHTML = `<section class="shift ${id}">
        <div class="qmhead"><b></b><div class="qmtime"></div></div>
        <div class="qmbar"><i></i></div><div class="station"></div>
        <strong role="status"></strong></section>`;
      const $ = s => host.querySelector(s);
      const board = $('.station'), status = $('[role=status]'), menu = document.querySelector('#menu');
      const clock = $('.qmtime'), bar = $('.qmbar i'), count = $('.qmhead b');
      let round, start, ready = 0, ended = false, messageUntil = 0;
      function next() {
        start = state.t;
        round = spec.round(board,diff,state.score);
        count.textContent = '完成 ' + state.score + ' / ' + spec.target;
        status.textContent = spec.blurb;
      }
      function finish() {
        ended = true;
        const perf = state.score / spec.target;
        done({success: perf >= .5, perf, title: perf >= .5 ? spec.win : spec.lose,
          text: `完成 ${state.score} / ${spec.target}　·　失手 ${state.wrong} 次`});
      }
      function press(b) {
        if (!b || b.disabled || ended || !menu.hidden || state.t < ready) return;
        const result = round.input(b.dataset.key,b);
        judge(result);
      }
      function judge(result) {
        if (result === false) {
          OM.audio.bad(); state.wrong++; state.t += 2;
          if (id==='mic') { next(); ready=state.t+.12; }
          status.textContent = '失手！ −2 秒'; messageUntil = state.t + .65;
          if (state.t >= duration) finish();
        } else if (result) {
          OM.audio.good();
          if (++state.score === spec.target) {count.textContent='完成 '+state.score+' / '+spec.target; return finish();}
          next(); ready = state.t + .12;
          status.textContent = '✓ 搞掂！　' + state.score + ' / ' + spec.target; messageUntil = state.t + .55;
        } else OM.audio.blip();
      }
      board.onclick = e => press(e.target.closest('button'));
      function key(e) {
        if (e.altKey || e.ctrlKey || e.metaKey || !menu.hidden || !/^[1-9 ]$/.test(e.key)) return;
        const b = board.querySelector(`[data-key="${e.key}"]`);
        if (b) { e.preventDefault(); if (!e.repeat) press(b); }
      }
      next();
      document.addEventListener('keydown',key);
      const stop = OM.g.loop(dt => {
        if (ended) return;
        state.t += dt;
        clock.textContent = Math.max(0,Math.ceil(duration-state.t));
        bar.style.width = Math.max(0,100*(1-state.t/duration))+'%';
        if (state.t >= duration) return finish();
        if (messageUntil && state.t >= messageUntil) { status.textContent = spec.blurb; messageUntil = 0; }
        const verdict = round.tick?.(state.t-start);
        if (typeof verdict === 'boolean') judge(verdict);
        clock.classList.toggle('urgent',duration-state.t<=5);
      });
      return () => { ended = true; stop(); board.onclick = null; document.removeEventListener('keydown',key); };
    }};
  }
})(window.OM);
