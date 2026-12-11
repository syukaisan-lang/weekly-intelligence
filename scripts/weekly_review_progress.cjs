// Derive resumable AI-review coverage from source-bound public records.
// This is a checkpoint, not a user preference label and not a ranking override.
const policy=require('../weekly-priority-policy.js');
function checkpoint(a,ledger){
  const r=ledger?.checked?.[String(a.id)];
  if(!r||r.source_signature!==policy.sourceSignature(a)||r.review_version!==policy.REVIEW_VERSION||r.two_pass!==true)
    return 'pending';
  if(r.verdict==='uncertain'&&typeof r.reason==='string'&&r.reason.trim())
    return 'evidence_blocked';
  if(!['recommend','brief','skip'].includes(r.verdict)||!['medium','high'].includes(r.confidence))return 'pending';
  const text=[a.summary||'',a.content_excerpt||''];
  if(!Array.isArray(r.evidence)||!r.evidence.length||r.evidence.length>2||
    r.evidence.some(q=>typeof q!=='string'||q.trim().length<12||q.length>220||!text.some(t=>t.includes(q))))
    return 'pending';
  if(r.verdict==='recommend'&&(!r.use||!r.gain||!r.domain))return 'pending';
  return 'reviewed';
}
module.exports={checkpoint};
