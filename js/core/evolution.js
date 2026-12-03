export const evolutionCost = rule => Math.ceil(rule.amount*13/10);

// Una evolución ramificada se paga con un único tipo permitido por esa rama.
export function evolutionPayment(rule, balances, preferredEssence, branched=false) {
  const amount=evolutionCost(rule);
  const pools=rule.essences.map(type=>({type, count:balances[type]??0, tie:Math.random()}))
    .filter(pool=>pool.count>0);
  if (branched) {
    const pool=pools.filter(p=>p.count>=amount).sort((a,b)=>
      Number(b.type===preferredEssence)-Number(a.type===preferredEssence) || b.count-a.count)[0];
    return pool ? {type:pool.type,amount,parts:[{type:pool.type,amount}]} : null;
  }
  let remaining=amount;
  const parts=[];
  for (const pool of pools.sort((a,b)=>a.count-b.count || a.tie-b.tie)) {
    const used=Math.min(remaining,pool.count);
    parts.push({type:pool.type,amount:used});
    remaining-=used;
    if (!remaining) return {type:parts.at(-1).type,amount,parts};
  }
  return null;
}
