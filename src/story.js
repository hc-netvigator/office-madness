/* Office Madness — storyline & dialogue data (Hong Kong Cantonese).
   Flow lives in main.js; the words live here so writers can edit without touching logic. */
(function (root) {
  const OM = (root.OM = root.OM || {});

  OM.STORY = {
    prologue: [
      ['sys', '你終於搵到份工：「宏圖偉業（亞洲）有限公司」Junior Analyst。'],
      ['sys', '聽朝第一日返工。目標好簡單：做好份工，準時 18:00 放工。'],
      ['hr', '月薪 $15,400。Day 4 同 Day 7 評核，準時交嘢、準時返工、信任同人緣都有分。撳右上角「職涯」睇詳情。'],
      ['me', '應該……唔會太難掛？'],
      ['sys', '23:30，你熄燈瞓覺。黑暗中傳嚟一陣「嗡——」'],
    ],

    tasks: {
      audit:{id:'audit',name:'退款差異表',hours:4,kind:'report',penalty:{trust:-6}},
      trace:{id:'trace',name:'取消單時間線',hours:4.5,kind:'email',penalty:{trust:-8,warning:1}},
      repair:{id:'repair',name:'重複過數修正方案',hours:4.5,kind:'report',penalty:{trust:-6}},
      pitch:{id:'pitch',name:'客戶書面解釋',hours:4,kind:'deck',penalty:{trust:-8,warning:1}},
      exp: { id: 'exp', name: '上月開支表', hours: 3.5, kind: 'report', penalty: { trust: -5 } },
      report: { id: 'report', name: '季度報告', hours: 3, kind: 'report', penalty: { trust: -10, warning: 1 } },
      email: { id: 'email', name: '客戶 email 數據', hours: 3, kind: 'email', penalty: { trust: -5 } },
      deck: { id: 'deck', name: '管理層 presentation', hours: 2.5, kind: 'deck', penalty: { trust: -10, warning: 1 } },
      check: { id: 'check', name: '季度數字核對', hours: 2.5, kind: 'report', penalty: { trust: -5 } },
      format: { id: 'format', name: '幫黃經理排靚份 deck', hours: 1, kind: 'deck', penalty: { trust: -3 } },
      extra: { id: 'extra', name: '黃經理臨時加嘅嘢', hours: 1, kind: 'default', penalty: { trust: -4 } },
      late: { id: 'late', name: '「5 分鐘」小改動', hours: 2, kind: 'report', penalty: { trust: -6 } },
    },

    d4:{hr:'【糧單】每天按月薪 ÷ 22 出糧。升職另派一筆相等於月薪差額嘅獎金。'},
    d5:{hr:'【環保通告】即日起取消紙本申請。請列印附件，簽署確認已收悉。'},
    d6:{hr:'【溫馨提示】請於明天評核前填妥自評。評分欄已由上司代填。'},
    d7:{hr:'【人事部】七日評核完結。請用五分鐘完成以下四十五條問卷。'},
    dayCards: {
      4:['第四日','多咗八千蚊','客人收到兩次退款。今日收工前，仲有第一次升職評核。'],
      5:['第五日','邊個孭鑊','取消單唔見咗。會議紀錄就已經寫好。'],
      6:['第六日','貨倉奇兵','證據喺地下三樓。貨𨋢四點停。'],
      7:['第七日','你未熄咪','客人四點上線。六點，人事部公布最後評級。'],
      1: ['第一日', '受害者', '新人入職。一切都好正常……暫時。'],
      2: ['第二日', '覺醒', '原來呢間公司，有規律。'],
      3: ['第三日', '反抗', '今日，準時放工。'],
    },

    d1: {
      jason: [
        ['jason', '新人？我係 Jason。'],
        ['jason', '忠告：呢度冇朋友，只有 KPI。'],
        ['may', '（細聲）佢上個月搶咗我個 project。'],
      ],
      arrive: [
        ['sys', 'Day 1。新公司、新電腦、新 post-it。'],
        ['may', '早晨！你就係新嚟嗰位？我係 May，坐你隔籬。'],
        ['may', 'IT 話你個 Excel license 要三個月後先批，暫時用住我部舊手提先。'],
        ['wong', '哦！新人！歡迎歡迎！我係黃經理。'],
        ['wong', '我哋公司好重視 work-life balance 㗎！準時放工，絕對冇問題！'],
        ['wong', '嚟，呢份上月開支表，放工前搞掂佢。好簡單嘅。'],
        ['sys', '黃經理行咗返入房。'],
        ['may', '（細聲）佢講「準時放工」嗰陣……你記住佢嗰個笑容。'],
        ['me', '咩意思？'],
        ['may', '你遲啲就明。快啲開工啦。'],
      ],
      lunchMay: [
        ['may', '呢間茶餐廳個常餐係全中環最平，$60 有齊飲品。'],
        ['may', '教你一招：黃經理鍾意聽數字。佢問你做到邊，你講「核咗幾多個數」，佢會好開心。'],
        ['me', '咁佢有冇聽清楚個數係乜？'],
        ['may', '冇。但佢鍾意聽。'],
      ],
      lunchDesk: [['sys', '你喺枱度食個菠蘿包，順手做咗少少嘢。']],
      assign: [
        ['sys', '17:55。'],
        ['wong', '喂！新人！收工未呀？'],
        ['wong', '呢份季度報告，大概三個鐘就搞掂。'],
        ['wong', '唔駛急㗎，聽朝 9 點前畀我就得啦！現在開始你仲有成十幾個鐘做！'],
        ['sys', '18:00 正。黃經理拎起個袋，準時行咗去 lift。'],
        ['wong', '拜拜！記住，work-life balance 好重要㗎！'],
      ],
      mayTip: [
        ['may', '你都 OT 呀？'],
        ['may', '偷偷話你知：份季報黃經理只會睇第一版 summary 同個 chart。後面嗰啲唔使做到咁盡。'],
        ['sys', '（季度報告所需時間 −30 分鐘）'],
      ],
      hr: '【HR 通告】公司非常重視同事嘅 Work-Life Balance。由下月起，每月最後一個星期五將舉辦「準時放工分享會」，時間為 18:00 至 20:00，請準時出席。',
    },

    d2: {
      ling: [
        ['ling', '救命！我份 slide 啲字型全部爛晒！'],
        ['ling', '你幫我執 30 分鐘好唔好？我請你飲嘢！'],
      ],
      lingYes: [['ling', '你係天使！我欠你一次。']],
      lingNo: [['ling', '……好啦，我自己搞。'], ['sys', '阿 Ling 喺度對住個 mon 嘆氣。']],
      meeting: [
        ['wong', '全組 13:00 開會！'],
        ['wong', '主題：點樣減少開會。'],
        ['may', '（細聲）上次呢個會開咗三個鐘。'],
      ],
      meetingGood: [['wong', '好！大家都好投入。下星期再開一次。']],
      meetingSleep: [['wong', '……邊個扯鼻鼾？'], ['sys', '你扯鼻鼾嘅錄音，傳咗上公司 group。']],
      jason: [
        ['jason', '喂，你份客戶 email 數據借嚟睇下？'],
        ['jason', '我參考下格式啫，好快還你。'],
      ],
      jasonYes: [['jason', '多謝晒！'], ['sys', '佢笑得有啲太開心。']],
      jasonNo: [['jason', '小氣。'], ['sys', 'Jason 記住咗你。']],
      lingPayback: [['ling', '聽到喎！份 presentation 嘅設計交畀我，當還你人情！']],
      lunchMay: [
        ['may', '琴日 17:55 係咪中咗招？'],
        ['me', '你點知？'],
        ['may', '佢日日都咁㗎。17:55 準時派嘢，18:00 準時走人。'],
        ['may', '上個月 Jason 試過連續七日。第八日佢學精咗，17:50 扮去廁所，之後成晚冇返嚟。'],
        ['may', '咁大家都 OT 嘅？'],
        ['may', '你問下肥強啦。佢喺度做咗 12 年，未試過 OT。冇人知佢點做到。'],
      ],
      lunchDesk: [['sys', '你喺枱度食個餐蛋麵，望住 Excel 發呆，順手做咗少少嘢。']],
      assign: [
        ['sys', '17:55。你聽到背後有腳步聲。'],
        ['wong', '喂！你嚟得啱！聽朝管理層會議，幫我整份 presentation。'],
        ['me', '內容係……？'],
        ['wong', '你睇住辦啦！要有 impact 嘅！大概兩個半鐘。'],
        ['wong', '唔駛急，聽朝 9 點前畀我就得！'],
      ],
      hr: '【HR 通告】為減少不必要嘅會議，管理層將於每星期一 08:30 舉行「點樣減少開會」會議。出席率將納入年度 KPI。',
    },

    d3: {
      jasonSteal: [
        ['wong', '大家拍手！Jason 琴日份客戶分析好有 insight！'],
        ['jason', '多謝老細，我捱咗成晚。'],
        ['may', '（細聲）……嗰啲唔係你整嘅數據咩？'],
      ],
      jasonCaught: [
        ['sys', '17:50。Jason 揹住個袋，扮去廁所……'],
        ['wong', 'Jason！你嚟得啱，幫我睇份嘢！'],
        ['sys', 'Jason 中招。輪到你。'],
      ],
      keung: [
        ['sys', '茶水間。一個大肚腩男人慢慢沖緊杯奶茶。'],
        ['keung', '你就係嗰個連續兩晚中咗 17:55 嘅新仔？'],
        ['keung', '我係肥強。喺度做咗 12 年，一日 OT 都冇試過。'],
        ['keung', '聽住：黃經理 17:55 一定由房出嚟，行中間條走廊巡一圈，搵人派嘢。'],
        ['keung', '佢對眼淨係望前面。間格板擋到佢視線。茶水間同影印室都有盆栽可以匿。'],
        ['keung', '最重要：打卡機喺茶水間，18:00 正先打到卡。18:00 前唔好周圍行，企喺 lift 口等於舉手話「派嘢畀我」。'],
        ['keung', '17:58 之後佢會開始急，會行去 lift 嗰頭搵人。'],
        ['sys', '【解鎖】放工大逃亡。今日 17:55，試下準時走。'],
      ],
      lunchKeung: [
        ['keung', '請我食飯？識做。'],
        ['keung', '黃經理巡邏有固定路線：房門口 → 左邊走廊落去 → 底下行過去 → 右邊上返嚟 → 返房。'],
        ['keung', '我畫咗張圖畀你。仲有，佢行近你嗰陣，我會咳兩聲。'],
        ['sys', '【解鎖】逃亡時會顯示巡邏路線，肥強會咳嗽提醒你。'],
      ],
      lunchMay: [
        ['may', '今日想試下準時走？'],
        ['may', '加油。你走得甩，我請你飲嘢。'],
      ],
      lunchDesk: [['sys', '你喺枱度食個三文治，望住鐘：仲有五個鐘。']],
      prep: [['sys', '17:30。距離放工仲有 30 分鐘。你有時間做兩樣準備。']],
      caughtLine: '喂！你過嚟一陣先！我有份嘢……',
      escapedLines: [
        ['sys', 'Lift 門慢慢閂埋。'],
        ['wong', '喂——！你等陣先！我有份 Report……'],
        ['sys', '「叮。」'],
      ],
      drinks: [
        ['may', '飲杯！敬準時放工！'],
        ['keung', '第一次就走得甩，有前途。'],
        ['may', '不過記住，聽朝份季度數字核對都係要交㗎。走得甩唔等於唔使做。'],
      ],
      hr: '【HR 通告】恭喜各位順利完成本季！為表謝意，公司將送出每人一張「心靈充電」貼紙，請於 18:30 後到 HR 部領取。',
    },
    epilogue: {
      escaped: '肥強送咗本《鹹魚翻身指南》畀你。',
      jasonCopied: 'Jason 憑「佢嘅」客戶分析，升咗做 Team Lead。',
      jasonRival: 'Jason 開始喺你背後同黃經理飲咖啡。',
      may: 'May 約你逢星期五一齊準時放工。',
      ling: '阿 Ling 幫你畫咗張「準時放工」貼紙，貼喺你個 mon 度。',
      warned: 'HR 約你下星期一 09:00「傾下偈」。',
      otKing: '你嘅 OT 時數，排咗全組第一。冇人知。',
      teaser: '黃經理寄咗封 email：「由下星期開始，我 17:45 巡房。」',
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
