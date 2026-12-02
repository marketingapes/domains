// Fictional demo heuristics only. Never use this as a legal eligibility decision.
export const examples={
  abuse:'Fictional example: years ago I experienced abuse while living at a youth residential program.',
  injury:'Fictional example: I was rear-ended in a car accident and hurt my shoulder.',
  unclear:'Fictional example: something happened a few years ago and I need help understanding my options.'
};
export function suggestPath(story,answer=null){
 const mass=/\b(abuse|assault|mass tort|defective drug|defective product|toxic exposure)\b/i.test(story);
 const injury=/\b(car accident|car crash|rear-ended|vehicle collision|motorcycle crash|slip and fall)\b/i.test(story);
 if(mass&&injury)return answer===null?'clarify':'resource';
 if(mass)return 'btl';
 if(injury)return 'nil';
 if(answer===null)return 'clarify';
 return answer==='abuse'?'btl':answer==='accident'?'nil':'resource';
}
