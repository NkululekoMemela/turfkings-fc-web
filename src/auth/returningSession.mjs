const key = (projectId, uid) => `fanm-returning-session:${projectId}:${uid}`;
const email = value => String(value || '').trim().toLowerCase();
export function identityBelongsToUser(identity, user) {
  if (!identity || !user?.uid || !identity.clubId) return false;
  if (identity._sessionUid) return identity._sessionUid === user.uid;
  return Boolean(email(identity.email) && email(user.email) && email(identity.email) === email(user.email));
}
export function readReturningIdentity(storage, projectId, user) {
  if (!user?.uid) return null;
  try {
    const record = JSON.parse(storage.getItem(key(projectId, user.uid)) || 'null');
    if (!record) {
      // Recover a single existing Club identity on the first upgraded launch.
      const candidates = [];
      for (let index = 0; index < storage.length; index += 1) {
        const name = storage.key(index);
        if (!/^fanm_[a-z0-9_-]+_identity_v1$/.test(name || '')) continue;
        try {
          const identity = JSON.parse(storage.getItem(name));
          if (identityBelongsToUser(identity, user)) candidates.push(identity);
        } catch { /* Ignore a damaged legacy record. */ }
      }
      return candidates.length === 1 ? {...candidates[0], _sessionUid: user.uid} : null;
    }
    if (record.uid !== user.uid || record.projectId !== projectId) return null;
    const identity = {...record.identity, _sessionUid: record.uid};
    return identityBelongsToUser(identity, user) ? identity : null;
  } catch { return null; }
}
export function saveReturningIdentity(storage, projectId, user, identity) {
  if (!identityBelongsToUser(identity, user)) return false;
  try {
    storage.setItem(key(projectId, user.uid), JSON.stringify({
      uid: user.uid, projectId, identity: {...identity, _sessionUid: user.uid},
    }));
    return true;
  } catch { return false; }
}
