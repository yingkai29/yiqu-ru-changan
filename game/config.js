/* The web and local copies of PV01 play to the same ending. */
window.CHANGAN = {
 version: '1.0.0', saveKey: 'yiqu-changan-prologue-v1',
 media: {
  videoA: location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    ? 'assets/video/PV01.mp4'
    : 'assets/video/PV01-web.mp4',
  cover: 'assets/scenes/cover.webp', keeper: 'assets/scenes/keeper.webp',
  scroll: 'assets/scenes/scroll.webp', filmStart: 'assets/scenes/video-start.webp',
  filmEnd: 'assets/scenes/video-end.webp',
  subtitles: [
   {from:1.0,to:3.1,text:'长安入夜，华灯初上。'},
   {from:3.6,to:6.2,text:'今夜的盛宴，只等最后一曲。'}
  ],
  promptLeadSeconds: 1
 },
 dialogue: [
  '前头的曲调都在，唯独末尾四道声纹，怎么也寻不回来。',
  '这卷《长安声谱》，能记下世间的声音。',
  '旧时的、今日的，只要留下过回响，便有迹可循。',
  '每道声纹里，都藏着几种声音。把它们寻齐，声纹便会亮起。',
  '你可愿替我走这一趟？'
 ],
 responses: {
  accept:'好。沿着卷上的声纹去，听见什么，便带回来。',
  ask:'你瞧，最前面那道声纹，已经有动静了。'
 },
 chapter: {id:'chapter-01', title:'第一幕 · 城中寻声', implemented:true},
 motion: {crossfade:1100,ui:300,unroll:2400,activation:3600,character:48}
};
