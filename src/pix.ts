// Checkout Pix blindado para WebViews (Instagram/Facebook/Chrome) com recuperação automática

import { getSolarOffer } from './meta/offers.ts';

const PENDING_KEY = 'solar_merge_pending_pix';
const API_BASE =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.pages.dev')
    ? ''
    : 'https://solar-merge.pages.dev';

interface PendingPix {
  paymentId: string;
  offerId: string;
  createdAtMs: number;
}

export async function copyPixReliably(text: string): Promise<boolean> {
  if (!text) return false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback WebView
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0.01';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function checkPendingPixRecovery(): Promise<string | null> {
  // 1. Verifica retorno do Mercado Pago Checkout Pro (Cartão / Saldo MP) validando no servidor
  try {
    const params = new URLSearchParams(window.location.search);
    const mpPaymentId = params.get('payment_id') || params.get('collection_id');
    if (mpPaymentId && /^\d+$/.test(mpPaymentId)) {
      const r = await fetch(`${API_BASE}/api/pix/status?id=${encodeURIComponent(mpPaymentId)}`);
      if (r.ok) {
        const d = (await r.json()) as { status?: string; offerId?: string };
        if (d.status === 'approved' && d.offerId) {
          window.history.replaceState({}, '', window.location.pathname);
          localStorage.removeItem(PENDING_KEY);
          return d.offerId;
        }
      }
    }
  } catch {
    // Continua para verificação local
  }

  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const pending = JSON.parse(raw) as PendingPix;
    if (!pending.paymentId || Date.now() - pending.createdAtMs > 35 * 60_000) {
      localStorage.removeItem(PENDING_KEY);
      return null;
    }
    const r = await fetch(`${API_BASE}/api/pix/status?id=${encodeURIComponent(pending.paymentId)}`);
    if (!r.ok) return null;
    const data = (await r.json()) as { status?: string };
    if (data.status === 'approved') {
      localStorage.removeItem(PENDING_KEY);
      return pending.offerId;
    }
    if (data.status === 'rejected' || data.status === 'cancelled') {
      localStorage.removeItem(PENDING_KEY);
    }
  } catch {
    return null;
  }
  return null;
}

export async function restorePixByPaymentId(
  paymentId: string,
): Promise<{ ok: boolean; offerId?: string; message: string }> {
  const clean = paymentId.replace(/\D/g, '');
  if (!clean) return { ok: false, message: 'Digite o número da transação Pix do Mercado Pago.' };
  try {
    const r = await fetch(`${API_BASE}/api/pix/status?id=${encodeURIComponent(clean)}`);
    if (!r.ok) return { ok: false, message: 'Transação não encontrada.' };
    const data = (await r.json()) as { status?: string; offerId?: string };
    if (data.status === 'approved' && data.offerId) {
      return { ok: true, offerId: data.offerId, message: 'Compra restaurada com sucesso!' };
    }
    return { ok: false, message: `Status da transação: ${data.status ?? 'pendente'}.` };
  } catch {
    return { ok: false, message: 'Erro de conexão ao consultar Mercado Pago.' };
  }
}

export async function runPixCheckout(
  offerId: string,
): Promise<{ approved: boolean; paymentId?: string; error?: string }> {
  const offer = getSolarOffer(offerId);
  if (!offer) return { approved: false, error: 'Oferta inválida' };

  const loading = document.createElement('div');
  loading.className = 'modal';
  loading.innerHTML = `
    <div class="modal-box">
      <span class="badge">Pix Instantâneo</span>
      <h3 style="margin:12px 0 4px;font-family:var(--display);">Gerando Pix...</h3>
      <div style="font-size:22px;font-weight:800;color:var(--gold);">${offer.priceDisplay}</div>
      <p class="small-muted" style="margin-top:8px;">Conectando ao Mercado Pago</p>
    </div>
  `;
  document.body.appendChild(loading);

  try {
    const res = await fetch(`${API_BASE}/api/pix/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offerId }),
    });
    loading.remove();

    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      return { approved: false, error: err.error ?? 'Erro ao gerar Pix' };
    }

    const pix = (await res.json()) as {
      paymentId: string;
      qrCode: string;
      qrCodeBase64: string;
      ticketUrl?: string;
    };

    try {
      localStorage.setItem(
        PENDING_KEY,
        JSON.stringify({ paymentId: pix.paymentId, offerId, createdAtMs: Date.now() }),
      );
    } catch {
      // Ignora
    }

    const approved = await new Promise<boolean>((resolve) => {
      const modal = document.createElement('div');
      modal.className = 'modal';
      let done = false;

      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        window.clearInterval(timer);
        window.removeEventListener('focus', onReturn);
        document.removeEventListener('visibilitychange', onVis);
        modal.remove();
        if (ok) {
          try {
            localStorage.removeItem(PENDING_KEY);
          } catch {
            // Ignora
          }
        }
        resolve(ok);
      };

      const checkNow = async (manual = false) => {
        const msg = modal.querySelector('#sm-pix-msg');
        if (manual && msg) msg.textContent = 'Verificando confirmação no Mercado Pago...';
        try {
          const r = await fetch(`${API_BASE}/api/pix/status?id=${encodeURIComponent(pix.paymentId)}`);
          if (!r.ok) return;
          const d = (await r.json()) as { status?: string };
          if (d.status === 'approved') finish(true);
          else if (d.status === 'rejected' || d.status === 'cancelled') {
            if (msg) msg.textContent = 'Pagamento cancelado ou recusado.';
          } else if (manual && msg) {
            msg.textContent = 'Aguardando confirmação do banco (tente em 2s)...';
          }
        } catch {
          // Silencioso
        }
      };

      const onReturn = () => void checkNow(true);
      const onVis = () => {
        if (document.visibilityState === 'visible') void checkNow(true);
      };
      window.addEventListener('focus', onReturn);
      document.addEventListener('visibilitychange', onVis);

      modal.innerHTML = `
        <div class="modal-box">
          <span class="badge">Pix Instantâneo · Mercado Pago</span>
          <h3 style="margin:8px 0 2px;font-family:var(--display);font-size:18px;">${offer.title}</h3>
          <div style="font-size:24px;font-weight:800;color:var(--gold);margin-bottom:8px;">${offer.priceDisplay}</div>
          ${
            pix.qrCodeBase64
              ? `<img src="data:image/png;base64,${pix.qrCodeBase64}" alt="QR Code Pix" style="width:152px;height:152px;border-radius:12px;background:#fff;padding:6px;" />`
              : ''
          }
          <div style="text-align:left;background:rgba(255,255,255,0.04);border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin:8px 0;font-size:11.5px;color:#cbd5e1;line-height:1.45;">
            <strong>1.</strong> Copie o código Pix abaixo<br/>
            <strong>2.</strong> Cole no Pix Copia e Cola do seu banco<br/>
            <strong>3.</strong> Volte aqui — libera na hora!
          </div>
          <input id="sm-pix-input" type="text" readonly value="${pix.qrCode.replace(/"/g, '&quot;')}" style="width:100%;background:#070a14;color:#e2e8f0;border:1px solid rgba(56,189,248,0.4);border-radius:10px;padding:9px;font-size:11px;font-family:monospace;margin-bottom:8px;user-select:all;-webkit-user-select:all;" />
          <p id="sm-pix-msg" class="small-muted" style="margin:0 0 8px;">Aguardando pagamento Pix...</p>
          <button id="sm-pix-copy" class="btn btn-primary" style="margin-bottom:7px;">Copiar código Pix</button>
          <button id="sm-pix-verify" class="btn btn-green" style="margin-bottom:7px;padding:11px;">Já paguei — liberar agora</button>
          <button id="sm-card-btn" class="btn" style="width:100%;margin-bottom:7px;border-color:rgba(56,189,248,0.45);color:var(--cyan);">Pagar com Cartão / Saldo Mercado Pago</button>
          <button id="sm-pix-close" class="btn" style="width:100%;">Fechar</button>
        </div>
      `;

      document.body.appendChild(modal);

      const input = modal.querySelector('#sm-pix-input') as HTMLInputElement | null;
      input?.addEventListener('click', () => {
        input.focus();
        input.select();
        input.setSelectionRange(0, input.value.length);
      });

      modal.querySelector('#sm-pix-copy')?.addEventListener('click', async () => {
        const ok = await copyPixReliably(pix.qrCode);
        const btn = modal.querySelector('#sm-pix-copy');
        if (ok && btn) btn.textContent = 'Pix copiado! Abra seu banco';
        else if (input && btn) {
          input.focus();
          input.select();
          input.setSelectionRange(0, input.value.length);
          btn.textContent = 'Toque e segure no código acima para copiar';
        }
      });

      modal.querySelector('#sm-pix-verify')?.addEventListener('click', () => void checkNow(true));
      modal.querySelector('#sm-card-btn')?.addEventListener('click', async () => {
        const btn = modal.querySelector('#sm-card-btn');
        if (btn) btn.textContent = 'Abrindo Checkout Mercado Pago...';
        try {
          const r = await fetch(`${API_BASE}/api/checkout/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ offerId }),
          });
          if (r.ok) {
            const d = (await r.json()) as { checkoutUrl?: string };
            if (d.checkoutUrl) {
              window.location.href = d.checkoutUrl;
              return;
            }
          }
          if (btn) btn.textContent = 'Erro ao abrir cartão — use o Pix acima';
        } catch {
          if (btn) btn.textContent = 'Erro de conexão — use o Pix acima';
        }
      });
      modal.querySelector('#sm-pix-close')?.addEventListener('click', () => finish(false));

      const timer = window.setInterval(() => void checkNow(false), 1500);
    });

    return { approved, paymentId: pix.paymentId };
  } catch {
    loading.remove();
    return { approved: false, error: 'Sem conexão com o servidor Pix.' };
  }
}
