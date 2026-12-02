/* Sixteen collected cards, shared local sources across gameplay, folio, mix and export. */
window.CHANGAN_SOUND_LIBRARY=[
 {id:'city',name:'城中回响',chapter:'城中寻声',cards:[
  {id:'city-bell',name:'钟声',voice:'record0',sample:'chapters/assets/audio/bell.wav',source:'本次旅程 · 钟声',pitch:57},
  {id:'city-call',name:'摊贩叫卖',voice:'record1',sample:'chapters/assets/audio/vendor.mp3',source:'本次旅程 · 项目叫卖录音',pitch:69},
  {id:'city-hoof',name:'车轮马蹄',voice:'record2',sample:'chapters/assets/audio/carriage.mp3',source:'本次旅程 · 项目音效',pitch:53},
  {id:'city-step',name:'行人脚步',voice:'record3',sample:'chapters/assets/audio/cloth-footsteps.wav',source:'本次旅程 · 项目音效',pitch:46}]},
 {id:'speech',name:'街巷乡音',chapter:'街巷听言',cards:[
  {id:'speech-greet',name:'商贩招呼',voice:'record4',sample:'chapters/assets/audio/line-1.mp3',source:'本次旅程 · 项目方言录音',text:'来咧？往这达坐。',pitch:72},
  {id:'speech-tell',name:'顾客诉苦',voice:'record5',sample:'chapters/assets/audio/line-2.mp3',source:'本次旅程 · 项目方言录音',text:'额今儿个跑了一晌，心里木乱得很，先给额来碗面！',pitch:64},
  {id:'speech-reply',name:'商贩应承',voice:'record6',sample:'chapters/assets/audio/line-3.mp3',source:'本次旅程 · 项目方言录音',text:'么麻达！你先坐着谝会儿闲传，面额现给你扯。',pitch:67},
  {id:'speech-hurry',name:'顾客催促',voice:'record7',sample:'chapters/assets/audio/line-4.mp3',source:'本次旅程 · 项目方言录音',text:'还谝啥哩！你克里马擦些，额都饿得心慌咧！',pitch:74}]},
 {id:'kitchen',name:'烟火成拍',chapter:'烟火成拍',cards:[
  {id:'kitchen-pat',name:'扯面拍案',voice:'record8',sample:'assets/act-audio/3.1_扯面拍案.mp3',source:'指定油泼面音源',pitch:60},
  {id:'kitchen-boil',name:'下面入锅',voice:'record9',sample:'assets/act-audio/3.2_下面入锅.mp3',source:'指定油泼面音源',pitch:48},
  {id:'kitchen-bowl',name:'捞面入碗',voice:'record10',sample:'assets/act-audio/3.3_捞面入碗.mp3',source:'指定油泼面音源',pitch:60},
  {id:'kitchen-oil',name:'热油泼辣',voice:'record11',sample:'assets/act-audio/3.4_热油泼辣.mp3',source:'指定油泼面音源',pitch:65}]},
 {id:'mountain',name:'山河应和',chapter:'山河应和',cards:[
  {id:'mountain-drum',name:'腰鼓',voice:'record12',sample:'assets/act-audio/4.1_腰鼓单击.wav',source:'本地乐器采样',pitch:42},
  {id:'mountain-gong',name:'锣',voice:'record13',sample:'assets/act-audio/4.2_锣声.wav',source:'本地乐器采样',pitch:45},
  {id:'mountain-cymbal',name:'镲',voice:'record14',sample:'assets/act-audio/4.3_镲声.wav',source:'本地乐器采样',pitch:79},
  {id:'mountain-ensemble',name:'群鼓齐奏',voice:'record15',sample:'assets/act-audio/4.4_群鼓齐奏.wav',source:'Mountain Emperor · Kevin MacLeod（CC BY 4.0）五秒节选',pitch:42}]}
];
// Replace a card's voice with a decoded local sample in score.js; IDs and saved recipes stay stable.
