'use strict';

const Account = (() => {
  const finishKey = 'fs-hub-account-setup';
  const appUrl = new URL('./', location.href).href;
  const hash = new URLSearchParams(location.hash.slice(1));
  const incomingType = hash.get('type');
  const linkError = hash.has('error');
  const sdk = window.supabase?.createClient(
    'https://rneenuhsoqhspqekgskj.supabase.co',
    'sb_publishable_jP0PwEOiLF3ymiomBqPKew_4jtzz2Tu',
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
  const gate = document.getElementById('account-gate');
  const content = document.getElementById('account-content');
  let output;
  let currentSession = null;
  let view = '';
  let pendingSetup = null;
  let linkMode = ['invite', 'recovery'].includes(incomingType) ? incomingType : '';

  function pendingMode(user) {
    if (pendingSetup?.id === user.id) return pendingSetup.mode;
    try {
      const saved = JSON.parse(localStorage.getItem(finishKey));
      return saved?.id === user.id ? saved.mode : '';
    } catch { return ''; }
  }

  function setMode(user, mode) {
    pendingSetup = mode ? { id: user.id, mode } : null;
    try {
      if (mode) localStorage.setItem(finishKey, JSON.stringify({ id: user.id, mode }));
      else localStorage.removeItem(finishKey);
    } catch { /* Sigue disponible durante esta sesión. */ }
  }

  function render(mode, message = '') {
    view = mode;
    gate.hidden = false;
    const email = '<label class="f"><span>Correo</span><input name="email" type="email" autocomplete="username" required></label>';
    const title = { login: 'Iniciar sesión', signup: 'Crea tu cuenta', invite: 'Activa tu cuenta', recovery: 'Nueva contraseña', request: 'Recuperar contraseña', unavailable: 'Acceso no disponible' };
    const password = (autocomplete, label) => `<label class="f"><span>${label}</span><input name="password" type="password" autocomplete="${autocomplete}" ${autocomplete === 'new-password' ? 'minlength="8"' : ''} required></label>`;
    const name = '<label class="f"><span>Nombre o apodo</span><input name="name" maxlength="32" autocomplete="nickname" required></label>';
    const back = '<button type="button" class="account-text" data-account-view="login">Volver a iniciar sesión</button>';
    let body;
    if (mode === 'login') {
      body = `<form>${email}${password('current-password', 'Contraseña')}<button class="btn">Entrar</button></form>
        <div class="account-actions"><button type="button" class="account-text" data-account-view="signup">Registrarme</button>
        <button type="button" class="account-text" data-account-view="request">Olvidé mi contraseña</button></div>`;
    } else if (mode === 'signup') {
      body = `<form>${name}${email}${password('new-password', 'Contraseña de al menos 8 caracteres')}<button class="btn">Crear cuenta</button></form>${back}`;
    } else if (mode === 'request') {
      body = `<form>${email}<button class="btn">Enviar enlace</button></form>${back}`;
    } else if (mode === 'unavailable') {
      body = '<button type="button" class="btn" data-account-reload>Reintentar</button>';
    } else {
      body = `<form>${mode === 'invite' ? name : ''}${password('new-password', 'Elige una contraseña de al menos 8 caracteres')}<button class="btn">${mode === 'invite' ? 'Activar mi cuenta' : 'Guardar contraseña'}</button></form><button type="button" class="account-text" data-account-signout>Salir</button>`;
    }
    content.innerHTML = `<p class="eyebrow">Freedom System</p><h1 class="h1">${title[mode]}</h1>${body}<p class="account-message" role="status"></p>`;
    content.querySelector('.account-message').textContent = message;
  }

  function handleSession(event, session) {
    const previous = currentSession?.user.id;
    currentSession = session;
    if (session) {
      if (event === 'PASSWORD_RECOVERY') linkMode = 'recovery';
      if (linkMode) {
        setMode(session.user, linkMode);
        linkMode = '';
      }
      const pending = pendingMode(session.user);
      if (pending) {
        output(null);
        if (view !== pending) render(pending);
      } else {
        gate.hidden = true;
        view = '';
        output(session.user);
      }
    } else {
      output(null);
      const invalidLink = linkError || linkMode;
      linkMode = '';
      if (previous || !view) render('login', invalidLink ? 'El enlace caducó o dejó de estar disponible.' : '');
    }
  }

  function start(onUser) {
    output = onUser;
    if (!sdk) {
      render('unavailable', 'No se pudo cargar el inicio de sesión. Comprueba tu conexión.');
      return;
    }
    sdk.auth.onAuthStateChange((event, session) => {
      // Las consultas del cliente van fuera del callback de Auth para evitar bloquear la renovación.
      setTimeout(() => handleSession(event, session), 0);
    });
  }

  content.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (button?.dataset.accountView) render(button.dataset.accountView);
    if (button?.hasAttribute('data-account-reload')) location.reload();
    if (button?.hasAttribute('data-account-signout')) {
      button.disabled = true;
      try {
        const { error } = await sdk.auth.signOut({ scope: 'local' });
        if (error) throw error;
      } catch {
        content.querySelector('.account-message').textContent = 'No se pudo cerrar la sesión. Vuelve a intentarlo.';
        button.disabled = false;
      }
    }
  });
  content.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target, values = new FormData(form);
    const message = content.querySelector('.account-message');
    const submit = form.querySelector('button[type=submit], button');
    const mode = view;
    const fields = Object.fromEntries(values);
    const name = fields.name?.trim();
    if ((mode === 'signup' || mode === 'invite') && !name) {
      message.textContent = 'Escribe tu nombre o apodo.';
      return;
    }
    submit.disabled = true;
    message.textContent = '';
    try {
      if (mode === 'login') {
        const { error } = await sdk.auth.signInWithPassword({ email: fields.email.trim(), password: fields.password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await sdk.auth.signUp({
          email: fields.email.trim(),
          password: fields.password,
          options: { data: { display_name: name }, emailRedirectTo: appUrl },
        });
        if (error) throw error;
        if (!data.session) {
          message.textContent = 'Revisa tu correo para confirmar la cuenta. Si ya tienes una cuenta, inicia sesión.';
        }
      } else if (mode === 'request') {
        const { error } = await sdk.auth.resetPasswordForEmail(fields.email.trim(), { redirectTo: appUrl });
        if (error) throw error;
        message.textContent = 'Si el correo tiene una cuenta activa, recibirá un enlace para cambiar la contraseña.';
      } else {
        const { data, error } = await sdk.auth.updateUser({ password: fields.password, ...(name && { data: { display_name: name } }) });
        if (error) throw error;
        setMode(data.user, '');
        handleSession('USER_UPDATED', { ...currentSession, user: data.user });
      }
    } catch (error) {
      const messages = {
        invalid_credentials: 'Revisa el correo y la contraseña.',
        weak_password: 'Elige una contraseña más segura.',
        user_already_exists: 'Ya existe una cuenta con ese correo. Puedes iniciar sesión.',
        email_address_invalid: 'Escribe una dirección de correo válida.',
        email_address_not_authorized: 'La recuperación por correo aún no está disponible para esta dirección.',
        over_request_rate_limit: 'Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.',
      };
      message.textContent = messages[error.code] || 'No se pudo completar la solicitud. Intenta de nuevo.';
    } finally {
      submit.disabled = false;
    }
  });

  return {
    start,
    async signOut() {
      const { error } = await sdk.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    async presence(action) {
      const request = sdk.rpc('daily_presence', { action });
      const { data, error } = await request.abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
      return data;
    },
    async activateRank(ownerId) {
      const { error } = await sdk.rpc('activate_trader_rank', { owner_id: ownerId }).abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
    },
    async rank(ownerId) {
      const { data, error } = await sdk.from('trader_progress').select('score,streak,visits,consistency,games,journal,positive')
        .eq('user_id', ownerId).single().abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
      return Rank.progress(data);
    },
    async rankOperation(ownerId, record) {
      const { error } = await sdk.rpc('sync_rank_operation', {
        owner_id: ownerId, operation_id: record.id, operation: record.operation,
      }).abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
    },
    async startRankGame(ownerId, game, emotion) {
      const { data, error } = await sdk.from('trader_game_sessions').insert({ user_id: ownerId, game, emotion })
        .select('id').single().abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
      return data.id;
    },
    async finishRankGame(sessionId) {
      const { data, error } = await sdk.rpc('finish_trader_game', { session_id: sessionId }).abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
      return data;
    },
  };
})();
