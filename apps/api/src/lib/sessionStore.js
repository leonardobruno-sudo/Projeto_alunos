/**
 * Papel de `sessionStore`: oferece recursos compartilhados ao servidor, como sessão, permissões, respostas e acesso ao banco.
 * Este arquivo recebe ou produz dados para os módulos indicados pelos imports e exports abaixo.
 */
/**
 * Armazena sessões do Express no SQLite, controla sua validade e
 * remove registros expirados.
 */
const session = require('express-session');
const { runSql, getSql } = require('./database');

const DEFAULT_TTL_MS = 60 * 60 * 1000;

function getExpiry(sessionData, fallbackTtlMs) {
  const expires = sessionData?.cookie?.expires ? new Date(sessionData.cookie.expires).getTime() : NaN;
  if (Number.isFinite(expires)) return expires;

  const maxAge = Number(sessionData?.cookie?.maxAge);
  if (Number.isFinite(maxAge) && maxAge > 0) return Date.now() + maxAge;

  return Date.now() + fallbackTtlMs;
}

class SqliteSessionStore extends session.Store {
  constructor({ ttlMs = DEFAULT_TTL_MS } = {}) {
    super();
    this.ttlMs = ttlMs;
  }

  get(sid, callback) {
    getSql('SELECT sess FROM sessoes WHERE sid = ? AND expires > ?', [sid, Date.now()])
      .then(async (row) => {
        if (!row) return callback(null, null);
        try {
          return callback(null, JSON.parse(row.sess));
        } catch (_error) {
          await runSql('DELETE FROM sessoes WHERE sid = ?', [sid]);
          return callback(null, null);
        }
      })
      .catch(callback);
  }

  set(sid, sessionData, callback = () => {}) {
    const serializedSession = JSON.stringify(sessionData);
    const expires = getExpiry(sessionData, this.ttlMs);

    runSql(
      'INSERT INTO sessoes (sid, sess, expires) VALUES (?, ?, ?) ' +
      'ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires',
      [sid, serializedSession, expires]
    ).then(async () => {
      await runSql('DELETE FROM sessoes WHERE expires <= ?', [Date.now()]);
      callback(null);
    }).catch(callback);
  }

  destroy(sid, callback = () => {}) {
    runSql('DELETE FROM sessoes WHERE sid = ?', [sid]).then(() => callback(null), callback);
  }

  touch(sid, sessionData, callback = () => {}) {
    const serializedSession = JSON.stringify(sessionData);
    const expires = getExpiry(sessionData, this.ttlMs);
    runSql('UPDATE sessoes SET sess = ?, expires = ? WHERE sid = ?', [serializedSession, expires, sid])
      .then(() => callback(null), callback);
  }
}

module.exports = {
  SqliteSessionStore
};
