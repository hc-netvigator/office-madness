/* Career sheet, review rules and migration of v0.3/v0.4 morning checkpoints. */
(function (OM) {
  const team = {mayRel:'May',keungRel:'肥強',jasonRel:'Jason',lingRel:'阿 Ling'};
  const ranks = [['Junior Analyst',15400],['Analyst',18700],['Senior Analyst',23100]];
  function init(s) {
    s.jasonRel ??= s.flags.jasonRival ? 10 : s.flags.jasonCopied ? 30 : 20;
    s.lingRel ??= s.flags.lingHelped ? 35 : 20;
    s.rank ??= 0;
    s.reviews ??= [];
    s.caseWins ??= 0;
    s.version = 2;
  }
  function review(s) {
    const final = s.day===7;
    const factors = [
      ['準時交功課',Math.min(40,Math.round(s.merit*4/(final?9:6))),40],
      ['黃經理信任',Math.round(s.trust/5),20],
      ['準時返工',Math.max(0,15-s.stats.lateDays*3),15],
      ['同事支持',Object.keys(team).filter(k=>s[k]>=35).length*3,12],
      ['退款專案',Math.round(13*s.caseWins/(final?4:1)),13],
    ];
    const penalty = s.warnings*10 + s.stats.tasksLate*2;
    const score = Math.max(0,factors.reduce((sum,x)=>sum+x[1],0)-penalty);
    const required = s.rank===1 ? 83 : 70;
    const promoted = score>=required && s.warnings<2;
    return {day:s.day,factors,penalty,score,required,from:s.rank,to:s.rank+Number(promoted)};
  }
  function sheet(s) {
    const [name,pay]=ranks[s.rank];
    return `<div class="idcard"><small>宏圖偉業　／　STAFF　0${s.day}</small><b>${name}</b>
      <span>月薪 $${pay.toLocaleString('en-US')}　·　功績 ${s.merit}</span></div>
      <div class="friends">${Object.entries(team).map(([key,label])=>`<div><b>${label}</b> ${s[key]}
        <i><em style="width:${s[key]}%"></em></i><small>${s[key]>=35?'✓ 撐你':s[key]<15?'有心病':'普通同事'}</small></div>`).join('')}</div>
      <p class="small">好感 35 就會撐你。Day 4、7 評核，每個支持者加 3 分。</p>`;
  }
  OM.career = {team,ranks,init,review,sheet};
})(globalThis.OM);
