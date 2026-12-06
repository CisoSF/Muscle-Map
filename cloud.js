// Login (email/senha + Google) e Firestore, no lugar do db/user do Claude.
(function () {
  const $ = s => document.querySelector(s);
  const cfg = window.MM_FIREBASE_CONFIG;
  const configured = !!(window.firebase && cfg && cfg.apiKey && !/COLE_AQUI/.test(cfg.apiKey));
  const native = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const FA = () => Capacitor.registerPlugin('FirebaseAuthentication');
  const ERR = {
    'auth/invalid-email': 'Email inválido.',
    'auth/missing-password': 'Digite a senha.',
    'auth/weak-password': 'Senha fraca: use pelo menos 6 caracteres.',
    'auth/email-already-in-use': 'Esse email já tem conta. Toque em Entrar.',
    'auth/invalid-credential': 'Email ou senha incorretos.',
    'auth/user-not-found': 'Email ou senha incorretos.',
    'auth/wrong-password': 'Email ou senha incorretos.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco.',
    'auth/network-request-failed': 'Sem conexão. Tente de novo.',
    'auth/popup-closed-by-user': '',
    'auth/cancelled-popup-request': ''
  };
  function showErr(e) {
    const msg = String((e && e.message) || '');
    let m = ERR[e && e.code];
    if (m === undefined) m = /cancel/i.test(msg) ? '' : 'Não foi possível concluir. Tente de novo.';
    $('#lerr').textContent = m;
  }
  const MM = { configured };
  window.MM = MM;
  if (!configured) { MM.connect = async () => [null, null]; return; }

  firebase.initializeApp(cfg);
  const auth = firebase.auth(), db = firebase.firestore();
  try { db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch (e) {}

  const creds = () => [$('#lemail').value.trim(), $('#lpass').value];
  const busy = async fn => {
    $('#lerr').textContent = '';
    document.querySelectorAll('#login button').forEach(b => b.disabled = true);
    try { await fn(); } catch (e) { showErr(e); }
    document.querySelectorAll('#login button').forEach(b => b.disabled = false);
  };
  $('#lin').onclick = () => busy(() => auth.signInWithEmailAndPassword(...creds()));
  $('#lup').onclick = () => busy(() => auth.createUserWithEmailAndPassword(...creds()));
  $('#lrs').onclick = () => busy(async () => {
    const [em] = creds();
    if (!em) { $('#lerr').textContent = 'Digite seu email acima.'; return; }
    await auth.sendPasswordResetEmail(em);
    $('#lerr').textContent = 'Enviamos um link de redefinição para o seu email.';
  });
  $('#lgo').onclick = () => busy(async () => {
    if (native()) {
      const r = await FA().signInWithGoogle();
      const tok = r && r.credential && r.credential.idToken;
      if (!tok) throw new Error('cancel');
      await auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(tok));
    } else {
      await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    }
  });

  function renderAcct(u) {
    const a = $('#acct'); if (!a) return;
    a.textContent = '';
    const em = document.createElement('div'); em.className = 'em'; em.textContent = u.email || u.displayName || '';
    const b = document.createElement('button'); b.textContent = 'Sair da conta';
    b.onclick = async () => {
      try { if (native()) await FA().signOut(); } catch (e) {}
      await auth.signOut();
    };
    a.append(em, b);
  }

  MM.connect = () => new Promise(res => {
    let done = false;
    auth.onAuthStateChanged(u => {
      if (u) {
        $('#login').hidden = true;
        renderAcct(u);
        if (!done) { done = true; res([db, { id: async () => u.uid, can: async () => true, profiles: async () => ({}) }]); }
      } else if (done) {
        location.reload();           // saiu da conta: recomeça limpo
      } else {
        $('#login').hidden = false;
      }
    });
  });
})();
