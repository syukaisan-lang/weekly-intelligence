const assert=require('node:assert/strict');
const policy=require('../weekly-priority-policy.js');
const examples=[
  ['越境ECの購買データから広告効果を分析','跨境EC'],
  ['海外向け通販のCVRを比較','跨境EC'],
  ['電通がシニア・プレシニアの購買行動を調査','老年群体'],
  ['再雇用のシニア部下を支援する方法','老年群体'],
  ['ジャパネットはなぜ物づくりに挑むのか？ 自社ブランド開発の新会社「株式会社J PRIDE」を設立','成立或开业消息'],
  ['公式ストア第1号店を大阪・難波で開業','成立或开业消息'],
  ['中古バッグの購入に「抵抗ある」は56.8%','二手与再流通'],
  ['リユース市場の売上を調査','二手与再流通'],
  ['古着に求める価値は安さ','二手与再流通'],
  ['マーケティング向けAIエージェント開発の子会社AI Anchor設立','成立或开业消息'],
  ['プーマ、公式販売チャネルTikTok Shopをオープン','成立或开业消息'],
  ['ビームスがミルクティー専門店を初めて単独出店','成立或开业消息'],
  ['eBayの日本セラー出品アイテムの販売動向','跨境EC']
];
for(const [title,expected] of examples){
  const a={title,id:title,summary:'広告の購買率を比較すると売上が20%増加した。施策の改善手順を分析した。',content_checked:true};
  a.priority_review={version:policy.REVIEW_VERSION,source_signature:policy.sourceSignature(a),two_pass:true,verdict:'recommend',confidence:'high',use:'EC分析',gain:'比較の方法',domain:'EC',evidence:[a.summary]};
  assert.equal(policy.excludedTopic(a),expected);
  assert.equal(policy.assess(a).eligible,false);
  assert.equal(policy.assess(a).decision,'跳过');
}
for(const title of ['日本国内ECのCVR改善方法','シニアマネージャーが広告効果の測定方法を解説','新品の広告分析と価格戦略','消費者調査：国内の購買行動を分析','企業のGTM戦略と組織設計']){
  assert.equal(policy.excludedTopic({title,summary:'越境ECや高齢者、中古の話題を一部含む。'}),null,title);
}
console.log('Topic scope: 13 exclusion examples and 5 protected comparison examples passed; explicit reviews cannot re-promote.');

const footer={title:'新製品の発売',summary:'製品を発売するという発表。',content_excerpt:'製品の提供開始を発表した。'.repeat(25)+' 関連記事 他社の広告効果は前年比20%増加した。'};
assert(!policy.sourceText(footer).body.includes('前年比20%'));
