'use strict';

const ClassPush = (() => {
  let settings = null;

  function supported() {
    return window.isSecureContext && 'serviceWorker' in navigator && 'Notification' in window && 'PushManager' in window;
  }

  function show(panel, message, enabled, ready) {
    if (!panel.isConnected) return;
    const status = panel.querySelector('[data-push-status]');
    const button = panel.querySelector('[data-push-toggle]');
    status.textContent = message;
    button.disabled = !ready;
    button.textContent = enabled ? 'Desactivar notificaciones' : 'Activar notificaciones';
  }

  async function bind(panel) {
    if (!panel) return;
    if (!supported()) {
      const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      show(panel, ios ? 'Abre la app desde el icono de tu pantalla de inicio para activar las alertas.' : 'Este navegador no admite alertas de clases.', false, false);
      return;
    }
    if (Notification.permission === 'denied') {
      show(panel, 'Las notificaciones están bloqueadas. Puedes permitirlas en los ajustes del dispositivo o navegador.', false, false);
      return;
    }
    settings ||= Promise.all([
      navigator.serviceWorker.ready,
      Account.classNotification({ action: 'key' }),
    ]).catch(error => { settings = null; throw error; });
    try {
      const [registration, { publicKey }] = await settings;
      const applicationServerKey = Uint8Array.from(
        atob(publicKey.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0),
      );
      let subscription = await registration.pushManager.getSubscription();
      show(panel, subscription ? 'Alertas activadas en este dispositivo.' : 'Recibe un aviso cuando se programe una clase.', !!subscription, true);
      const owner = accountUser;
      panel.querySelector('[data-push-toggle]').onclick = async () => {
        if (owner !== accountUser) return;
        show(panel, 'Actualizando alertas…', !!subscription, false);
        try {
          if (subscription) {
            await Account.classNotification({ action: 'unsubscribe', endpoint: subscription.endpoint });
            await subscription.unsubscribe();
            subscription = null;
          } else {
            // Safari exige que subscribe se inicie directamente desde la pulsación.
            const next = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
            try { await Account.classNotification({ action: 'subscribe', subscription: next.toJSON() }); }
            catch (error) { await next.unsubscribe().catch(() => {}); throw error; }
            subscription = next;
          }
          show(panel, subscription ? 'Alertas activadas en este dispositivo.' : 'Las alertas están desactivadas en este dispositivo.', !!subscription, true);
        } catch {
          show(panel, Notification.permission === 'denied' ? 'Permite las notificaciones en los ajustes del dispositivo o navegador.' : 'No se pudieron actualizar las alertas. Intenta de nuevo.', !!subscription, true);
        }
      };
    } catch {
      show(panel, 'El servicio de alertas no está disponible en este momento.', false, false);
    }
  }

  async function disconnect() {
    if (!supported()) return;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const sub = await registration?.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
    } catch { /* La sesión se puede cerrar aunque no esté disponible el navegador de notificaciones. */ }
    settings = null;
  }

  return { bind, disconnect };
})();
