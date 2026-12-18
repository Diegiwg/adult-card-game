// ===== COMPATIBILIDADE DE GÊNERO/ORIENTAÇÃO E CONTATOS =====
// Módulo puro (também exportado para Bun/Node nos testes).
(function (root) {
  const STRING_RULES = new Set(['all', 'spread', 'spread2', 'ring', 'anypair']);

  function isAttractedTo(person, targetGender) {
    const gender = person && person.gender;
    const orientation = person && person.orientation;
    if (!gender || !orientation || !targetGender) return true;
    if (orientation === 'bixo') return true;
    if (orientation === 'hetero') return gender !== targetGender;
    if (orientation === 'gay') return gender === targetGender;
    return true;
  }

  function areMutuallyCompatible(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    return isAttractedTo(a, b.gender) && isAttractedTo(b, a.gender);
  }

  function getPlaceholders(template) {
    const found = new Set();
    for (const match of String(template || '').matchAll(/\{p(10|[1-9])(?::[a-z_]+)?\}/g)) {
      found.add(Number(match[1]));
    }
    return [...found].sort((a, b) => a - b);
  }

  const cardInfoCache = new WeakMap();

  function cardInfo(rawCard) {
    if (rawCard && typeof rawCard === 'object' && cardInfoCache.has(rawCard)) {
      return cardInfoCache.get(rawCard);
    }
    const text = typeof rawCard === 'string' ? rawCard : String((rawCard && rawCard.text) || '');
    const req = rawCard && typeof rawCard === 'object' && rawCard.requires ? rawCard.requires : {};
    const contact = req.contact === undefined ? [] : req.contact;
    const roles = req.roles && typeof req.roles === 'object' ? req.roles : {};
    const referenced = getPlaceholders(text);
    const placeholderCount = referenced.length ? Math.max(...referenced) : 0;
    const info = {
      text,
      minPlayers: Number(req.minPlayers) || 2,
      contact,
      roles,
      secret: req.secret === undefined ? null : Number(req.secret),
      referenced,
      placeholderCount,
      usesAll: text.includes('{todos}')
    };
    if (rawCard && typeof rawCard === 'object') cardInfoCache.set(rawCard, info);
    return info;
  }

  function isValidPair(pair, maxPlaceholder) {
    return Array.isArray(pair) && pair.length === 2 &&
      Number.isInteger(pair[0]) && Number.isInteger(pair[1]) &&
      pair[0] > 0 && pair[1] > 0 && pair[0] !== pair[1] &&
      pair[0] <= maxPlaceholder && pair[1] <= maxPlaceholder;
  }

  /** Valida a estrutura de uma regra de contato. Retorna lista de erros. */
  function validateRoles(roles, info) {
    const errors = [];
    if (roles === undefined || roles === null) return errors;
    if (typeof roles !== 'object' || Array.isArray(roles)) {
      errors.push('roles precisa ser objeto');
      return errors;
    }
    for (const [slot, gender] of Object.entries(roles)) {
      const n = Number(slot);
      if (!Number.isInteger(n) || n < 1 || n > info.placeholderCount) {
        errors.push(`role inválido para p${slot}`);
      }
      if (gender !== 'homem' && gender !== 'mulher') {
        errors.push(`gênero inválido em p${slot}: ${JsonString(gender)}`);
      }
    }
    return errors;
  }

  function JsonString(value) {
    return typeof value === 'string' ? value : String(value);
  }

  function roleGenderFor(info, slot) {
    const roles = info.roles || {};
    return roles[slot] || roles[String(slot)] || null;
  }

  function validateContactRule(rule, info) {
    const errors = [];
    const maxP = info.placeholderCount;
    const checkPair = (pair) => {
      if (!isValidPair(pair, maxP)) errors.push(`par inválido ${JSON.stringify(pair)}`);
    };

    if (rule === undefined || rule === null) {
      errors.push('contact ausente');
      return errors;
    }
    if (typeof rule === 'string') {
      if (!STRING_RULES.has(rule)) errors.push(`regra desconhecida: ${rule}`);
      return errors;
    }
    if (Array.isArray(rule)) {
      if (rule.length === 0) return errors;
      if (info.usesAll) errors.push('regra de pares não pode ser usada com {todos}');
      for (const item of rule) {
        if (Array.isArray(item)) {
          checkPair(item);
        } else if (item && typeof item === 'object' && Array.isArray(item.anyOf)) {
          if (!item.anyOf.length) errors.push('anyOf vazio');
          for (const pair of item.anyOf) checkPair(pair);
        } else if (item && typeof item === 'object' && item.anyOf) {
          errors.push('anyOf precisa ser array');
        } else {
          errors.push(`item de contato inválido: ${JSON.stringify(item)}`);
        }
      }
      return errors;
    }
    if (typeof rule === 'object') {
      if (Array.isArray(rule.anyOf)) {
        if (info.usesAll) errors.push('anyOf não pode ser usado com {todos}');
        if (!rule.anyOf.length) errors.push('anyOf vazio');
        for (const pair of rule.anyOf) checkPair(pair);
        return errors;
      }
      if ('star' in rule) {
        const n = rule.star;
        if (!Number.isInteger(n) || n < 1 || n > maxP) errors.push('star inválido');
        if (!info.usesAll && !info.placeholderCount) errors.push('star sem placeholder');
        if (rule.members !== undefined) {
          if (!Array.isArray(rule.members) || rule.members.length === 0) {
            errors.push('members inválido');
          } else {
            for (const m of rule.members) {
              if (!Number.isInteger(m) || m < 1 || m > maxP || m === n) errors.push('member inválido');
            }
            if (new Set(rule.members).size !== rule.members.length) errors.push('members repetidos');
          }
        }
        if (rule.teamScope !== undefined && typeof rule.teamScope !== 'boolean') errors.push('teamScope inválido');
        return errors;
      }
      if (Array.isArray(rule.hubs)) {
        const hubs = rule.hubs;
        if (!hubs.length) errors.push('hubs vazio');
        for (const n of hubs) {
          if (!Number.isInteger(n) || n < 1 || n > maxP) errors.push('hub inválido');
        }
        if (new Set(hubs).size !== hubs.length) errors.push('hubs repetidos');
        if (rule.teamScope !== undefined && typeof rule.teamScope !== 'boolean') errors.push('teamScope inválido');
        return errors;
      }
      if ('center' in rule) {
        const c = rule.center;
        if (!Number.isInteger(c) || c < 1 || c > maxP) errors.push('center inválido');
        const k = rule.minPartners;
        if (!Number.isInteger(k) || k < 0 || k > 9) errors.push('minPartners inválido');
        if (rule.restSpread !== undefined && typeof rule.restSpread !== 'boolean') errors.push('restSpread inválido');
        if (rule.teamScope !== undefined && typeof rule.teamScope !== 'boolean') errors.push('teamScope inválido');
        return errors;
      }
      if ('eachNeeds' in rule) {
        const k = rule.eachNeeds;
        if (!Number.isInteger(k) || k < 1 || k > 9) errors.push('eachNeeds inválido');
        return errors;
      }
      errors.push(`objeto de contato desconhecido: ${JSON.stringify(rule)}`);
      return errors;
    }
    errors.push('tipo de contact inválido');
    return errors;
  }

  const compatCache = new WeakMap();

  function compatiblePair(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (typeof a === 'object' && typeof b === 'object') {
      let byA = compatCache.get(a);
      if (byA && byA.has(b)) return byA.get(b);
      const result = areMutuallyCompatible(a, b);
      if (!byA) { byA = new WeakMap(); compatCache.set(a, byA); }
      byA.set(b, result);
      let byB = compatCache.get(b);
      if (!byB) { byB = new WeakMap(); compatCache.set(b, byB); }
      byB.set(a, result);
      return result;
    }
    return areMutuallyCompatible(a, b);
  }

  function groupScope(info, assignment, players) {
    if (info.usesAll) return players.slice();
    if (info.placeholderCount) return assignment.filter(Boolean);
    return [];
  }

  function allPairsCompatible(list) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (!compatiblePair(list[i], list[j])) return false;
      }
    }
    return true;
  }

  function anyPairCompatible(list) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (compatiblePair(list[i], list[j])) return true;
      }
    }
    return false;
  }

  function spreadCount(list, needed) {
    if (list.length < needed + 1) return false;
    for (const person of list) {
      let count = 0;
      for (const other of list) {
        if (other !== person && compatiblePair(person, other)) count++;
      }
      if (count < needed) return false;
    }
    return true;
  }

  function ringCompatible(list) {
    if (list.length <= 1) return true;
    if (list.length === 2) return compatiblePair(list[0], list[1]);
    for (let i = 0; i < list.length; i++) {
      if (!compatiblePair(list[i], list[(i + 1) % list.length])) return false;
    }
    return true;
  }

  function scopeForSpecialRule(rule, info, assignment, players) {
    if (rule && typeof rule === 'object' && !Array.isArray(rule) &&
        ('star' in rule || Array.isArray(rule.hubs) || 'center' in rule || 'eachNeeds' in rule)) {
      if (info.usesAll || rule.teamScope) return players.slice();
      return assignment.filter(Boolean);
    }
    return groupScope(info, assignment, players);
  }

  function evaluateRule(rule, assignment, players, info) {
    if (rule === undefined || rule === null) return true;
    if (typeof rule === 'string') {
      const scope = rule === 'ring' || rule === 'spread' || rule === 'spread2' || rule === 'all' || rule === 'anypair'
        ? groupScope(info, assignment, players)
        : [];
      if (rule === 'all') return allPairsCompatible(scope);
      if (rule === 'spread') return spreadCount(scope, 1);
      if (rule === 'spread2') return spreadCount(scope, 2);
      if (rule === 'ring') return ringCompatible(scope);
      if (rule === 'anypair') return anyPairCompatible(scope);
      return false;
    }
    if (Array.isArray(rule)) {
      return rule.every(item => evaluateConstraintItem(item, assignment, players, info));
    }
    return evaluateConstraintItem(rule, assignment, players, info);
  }

  function evaluateConstraintItem(item, assignment, players, info) {
    if (Array.isArray(item)) {
      const [a, b] = item;
      return compatiblePair(assignment[a - 1], assignment[b - 1]);
    }
    if (!item || typeof item !== 'object') return false;
    if (Array.isArray(item.anyOf)) {
      return item.anyOf.some(([a, b]) => compatiblePair(assignment[a - 1], assignment[b - 1]));
    }
    if ('star' in item) {
      const center = assignment[item.star - 1];
      if (!center) return false;
      let others;
      if (Array.isArray(item.members)) {
        others = item.members.map((n) => assignment[n - 1]);
        if (others.some((p) => !p)) return false;
      } else {
        const scope = scopeForSpecialRule(item, info, assignment, players);
        others = scope.filter(p => p !== center);
      }
      return others.every(p => p !== center && compatiblePair(center, p));
    }
    if (Array.isArray(item.hubs)) {
      const hubs = item.hubs.map(n => assignment[n - 1]).filter(Boolean);
      if (hubs.length !== item.hubs.length) return false;
      for (let i = 0; i < hubs.length; i++) {
        for (let j = i + 1; j < hubs.length; j++) {
          if (!compatiblePair(hubs[i], hubs[j])) return false;
        }
      }
      const scope = scopeForSpecialRule(item, info, assignment, players);
      const hubsSet = new Set(hubs);
      for (const other of scope) {
        if (hubsSet.has(other)) continue;
        for (const hub of hubs) {
          if (!compatiblePair(hub, other)) return false;
        }
      }
      return true;
    }
    if ('center' in item) {
      const center = assignment[item.center - 1];
      if (!center) return false;
      const scope = scopeForSpecialRule(item, info, assignment, players);
      const others = scope.filter(p => p !== center);
      let compatibleCount = 0;
      for (const other of others) {
        if (compatiblePair(center, other)) compatibleCount++;
      }
      if (compatibleCount < item.minPartners) return false;
      if (item.restSpread) {
        if (others.length < 2) return false;
        for (const other of others) {
          if (!others.some(p => p !== other && compatiblePair(other, p))) return false;
        }
      }
      return true;
    }
    if ('eachNeeds' in item) {
      const scope = scopeForSpecialRule(item, info, assignment, players);
      return spreadCount(scope, item.eachNeeds);
    }
    return false;
  }

  const fixedEdgesCache = new WeakMap();

  function fixedEdges(rule) {
    if (rule && typeof rule === 'object' && fixedEdgesCache.has(rule)) return fixedEdgesCache.get(rule);
    const edges = [];
    const anyOfs = [];
    const items = Array.isArray(rule) ? rule : (rule && typeof rule === 'object' && Array.isArray(rule.anyOf) ? [rule] : []);
    for (const item of items) {
      if (Array.isArray(item)) edges.push(item);
      else if (item && Array.isArray(item.anyOf)) anyOfs.push(item.anyOf);
    }
    const result = { edges, anyOfs };
    if (rule && typeof rule === 'object') fixedEdgesCache.set(rule, result);
    return result;
  }

  function partialValid(rule, count, assignment, players, info) {
    if (rule === 'all') {
      if (!allPairsCompatible(assignment.filter(Boolean))) return false;
    } else if (rule === 'spread' || rule === 'spread2') {
      const needed = rule === 'spread' ? 1 : 2;
      const assigned = assignment.filter(Boolean);
      const remainingSlots = count - assigned.length;
      const unused = players.filter(p => !assigned.includes(p));
      for (const person of assigned) {
        let current = 0;
        for (const other of assigned) {
          if (other !== person && compatiblePair(person, other)) current++;
        }
        let possible = 0;
        for (const candidate of unused) {
          if (compatiblePair(person, candidate)) possible++;
        }
        if (current + Math.min(possible, remainingSlots) < needed) return false;
      }
    } else if (rule === 'ring') {
      for (let i = 0; i < count - 1; i++) {
        if (assignment[i] && assignment[i + 1] && !compatiblePair(assignment[i], assignment[i + 1])) return false;
      }
      if (count > 1 && assignment[0] && assignment[count - 1] && assignment.every(Boolean)) {
        if (!compatiblePair(assignment[count - 1], assignment[0])) return false;
      }
    }

    if (rule && typeof rule === 'object' && !Array.isArray(rule)) {
      if ('star' in rule) {
        const centerIdx = rule.star - 1;
        const center = assignment[centerIdx];
        const memberIdx = Array.isArray(rule.members) ? rule.members.map(n => n - 1) : null;
        const assignedOthers = memberIdx
          ? memberIdx.map(i => assignment[i]).filter(Boolean)
          : assignment.filter((p, i) => p && i !== centerIdx);
        if (center) {
          if (!assignedOthers.every(other => compatiblePair(center, other))) return false;
        } else {
          const unused = players.filter(p => !assignment.includes(p));
          if (!unused.some(candidate => assignedOthers.every(other => compatiblePair(candidate, other)))) return false;
        }
      } else if (Array.isArray(rule.hubs)) {
        const hubIdx = rule.hubs.map((n) => n - 1);
        const assignedHubs = hubIdx.map(i => assignment[i]).filter(Boolean);
        if (assignedHubs.length > 1) {
          for (let i = 0; i < assignedHubs.length; i++) {
            for (let j = i + 1; j < assignedHubs.length; j++) {
              if (!compatiblePair(assignedHubs[i], assignedHubs[j])) return false;
            }
          }
        }
        const hubSet = new Set(hubIdx);
        for (let s = 0; s < count; s++) {
          const person = assignment[s];
          if (!person || hubSet.has(s)) continue;
          if (assignedHubs.length && !assignedHubs.every(h => compatiblePair(h, person))) return false;
        }
      }
    }

    const { edges, anyOfs } = fixedEdges(rule);
    for (const [a, b] of edges) {
      const pa = assignment[a - 1];
      const pb = assignment[b - 1];
      if (pa && pb && !compatiblePair(pa, pb)) return false;
    }

    // Forward checking barato para arestas fixas: todo slot ainda vazio precisa
    // ter ao menos um candidato livre compatível com os vizinhos já atribuídos.
    if (edges.length) {
      const assignedSet = new Set(assignment.filter(Boolean));
      const unused = players.filter(p => !assignedSet.has(p));
      for (let s = 0; s < count; s++) {
        if (assignment[s]) continue;
        const assignedNeighbors = [];
        for (const [a, b] of edges) {
          if (a - 1 === s && assignment[b - 1]) assignedNeighbors.push(assignment[b - 1]);
          else if (b - 1 === s && assignment[a - 1]) assignedNeighbors.push(assignment[a - 1]);
        }
        if (assignedNeighbors.length && !unused.some(c => assignedNeighbors.every(n => compatiblePair(c, n)))) {
          return false;
        }
      }
    }
    for (const pairs of anyOfs) {
      let allResolved = true;
      let anyTrue = false;
      for (const [a, b] of pairs) {
        const pa = assignment[a - 1];
        const pb = assignment[b - 1];
        if (!pa || !pb) { allResolved = false; continue; }
        if (compatiblePair(pa, pb)) anyTrue = true;
      }
      if (allResolved && !anyTrue) return false;
      if (!anyTrue) {
        // Se todos os pares já tiverem pelo menos um lado atribuído e nenhum ainda possível, poda.
        const stillPossible = pairs.some(([a, b]) => {
          const pa = assignment[a - 1];
          const pb = assignment[b - 1];
          if (!pa && !pb) return true;
          if (pa && pb) return compatiblePair(pa, pb);
          const fixed = pa || pb;
          return players.some(candidate => !assignment.includes(candidate) && compatiblePair(fixed, candidate));
        });
        if (!stillPossible) return false;
      }
    }
    // Regras puramente de grupo não dependem de pares; não poda parcial.
    return true;
  }

  /** Procura uma atribuição de participantes; retorna array de jogadores (slot 1..N) ou null. */
  function findAssignment(rawCard, players, rng) {
    const info = cardInfo(rawCard);
    if (!players || players.length < info.minPlayers) return null;
    const count = info.placeholderCount;

    if (count === 0) {
      if (info.usesAll) {
        return evaluateRule(info.contact, [], players, info) ? [] : null;
      }
      return evaluateRule(info.contact, [], players, info) ? [] : null;
    }
    if (count > players.length) return null;

    if (info.contact && typeof info.contact === 'object' && !Array.isArray(info.contact) && 'eachNeeds' in info.contact) {
      if (!evaluateRule(info.contact, [], players, info)) return null;
    }

    const base = players.slice();
    if (rng) {
      for (let i = base.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [base[i], base[j]] = [base[j], base[i]];
      }
    }

    const rule = info.contact;

    // Regras simétricas de grupo: ordem dos slots é irrelevante; buscar combinações.
    if (rule === 'spread' || rule === 'spread2') {
      const chosen = [];
      function comboSearch(start) {
        if (chosen.length === count) {
          return evaluateRule(rule, chosen.slice(), players, info) ? chosen.slice() : null;
        }
        const need = count - chosen.length;
        for (let i = start; i <= base.length - need; i++) {
          chosen.push(base[i]);
          const arr = chosen.concat(Array(count - chosen.length).fill(null));
          if (partialValid(rule, count, arr, players, info)) {
            const found = comboSearch(i + 1);
            if (found) return found;
          }
          chosen.pop();
        }
        return null;
      }
      return comboSearch(0);
    }

    if (rule === 'anypair') {
      if (count < 2) return null;
      const pair = [];
      outer: for (let i = 0; i < base.length; i++) {
        for (let j = i + 1; j < base.length; j++) {
          if (compatiblePair(base[i], base[j])) {
            pair.push(base[i], base[j]);
            break outer;
          }
        }
      }
      if (pair.length < 2) return null;
      const rest = base.filter(p => !pair.includes(p));
      return pair.concat(rest).slice(0, count);
    }

    if (rule && typeof rule === 'object' && !Array.isArray(rule) && 'eachNeeds' in rule) {
      return base.slice(0, count);
    }

    if (rule === 'ring') {
      const minDegree = count <= 1 ? 0 : count === 2 ? 1 : 2;
      const eligible = base.filter(p => base.filter(o => o !== p && compatiblePair(p, o)).length >= minDegree);
      if (eligible.length < count) return null;
      if (count <= 1) return eligible.slice(0, count);
      const ringAssign = Array(count).fill(null);
      const usedRing = new Set();
      function ringSearch(depth) {
        if (depth === count) {
          return compatiblePair(ringAssign[count - 1], ringAssign[0]) ? ringAssign.slice() : null;
        }
        for (const candidate of eligible) {
          if (usedRing.has(candidate)) continue;
          if (depth > 0 && !compatiblePair(ringAssign[depth - 1], candidate)) continue;
          if (depth === count - 1 && !compatiblePair(candidate, ringAssign[0])) continue;
          ringAssign[depth] = candidate;
          usedRing.add(candidate);
          const found = ringSearch(depth + 1);
          if (found) return found;
          usedRing.delete(candidate);
          ringAssign[depth] = null;
        }
        return null;
      }
      return ringSearch(0);
    }

    const { edges } = fixedEdges(rule);
    const degree = Array(count).fill(0);
    for (const [a, b] of edges) {
      degree[a - 1]++;
      degree[b - 1]++;
    }
    if (rule === 'all') {
      for (let i = 0; i < count; i++) degree[i] = count - 1;
    } else if (rule === 'ring') {
      for (let i = 0; i < count; i++) degree[i] = count > 2 ? 2 : 1;
    } else if (rule && typeof rule === 'object' && !Array.isArray(rule)) {
      if ('star' in rule) {
        const c = rule.star - 1;
        const memberCount = Array.isArray(rule.members) ? rule.members.length : count - 1;
        degree[c] = memberCount;
        if (Array.isArray(rule.members)) {
          for (const m of rule.members) degree[m - 1] = Math.max(degree[m - 1], 1);
        } else {
          for (let i = 0; i < count; i++) if (i !== c) degree[i] = Math.max(degree[i], 1);
        }
      } else if (Array.isArray(rule.hubs)) {
        const hubSet = new Set(rule.hubs.map((n) => n - 1));
        for (let i = 0; i < count; i++) {
          if (hubSet.has(i)) degree[i] = count;
          else degree[i] = Math.max(degree[i], hubSet.size);
        }
      }
    }

    const assignment = Array(count).fill(null);
    const used = new Set();

    function validCandidate(slot, candidate) {
      const requiredGender = roleGenderFor(info, slot + 1);
      if (requiredGender && candidate.gender !== requiredGender) return false;
      assignment[slot] = candidate;
      const ok = partialValid(rule, count, assignment, players, info);
      assignment[slot] = null;
      return ok;
    }

    function search(assignedCount) {
      if (assignedCount === count) {
        return evaluateRule(rule, assignment, players, info) ? assignment.slice() : null;
      }

      let bestSlot = -1;
      let bestCandidates = null;
      for (let s = 0; s < count; s++) {
        if (assignment[s]) continue;
        const candidates = base.filter(p => !used.has(p) && validCandidate(s, p));
        if (candidates.length === 0) return null;
        if (!bestCandidates || candidates.length < bestCandidates.length ||
            (candidates.length === bestCandidates.length && degree[s] > degree[bestSlot])) {
          bestSlot = s;
          bestCandidates = candidates;
        }
      }

      for (const candidate of bestCandidates || []) {
        assignment[bestSlot] = candidate;
        used.add(candidate);
        const result = search(assignedCount + 1);
        if (result) return result;
        used.delete(candidate);
        assignment[bestSlot] = null;
      }
      return null;
    }

    return search(0);
  }

  function hasValidAssignment(rawCard, players) {
    return findAssignment(rawCard, players, null) !== null;
  }

  const api = {
    STRING_RULES,
    isAttractedTo,
    areMutuallyCompatible,
    getPlaceholders,
    cardInfo,
    validateRoles,
    validateContactRule,
    evaluateRule,
    findAssignment,
    hasValidAssignment
  };

  root.GameCompatibility = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
