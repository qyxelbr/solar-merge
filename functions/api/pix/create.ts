// Cloudflare Pages Function — cria Pix real no Mercado Pago para SOLAR MERGE (Qyxel)

interface Env {
  MP_ACCESS_TOKEN?: string;
}

const PRICES: Record<string, { title: string; amount: number }> = {
  solar_rescue_290: { title: 'SOLAR MERGE - Resgate Solar (2 Martelos + 1 Pulso + 60 Gemas)', amount: 2.9 },
  solar_pack_990: { title: 'SOLAR MERGE - Arsenal Cósmico (6 Martelos + 4 Pulsos)', amount: 9.9 },
  solar_vip_1990: { title: 'SOLAR MERGE - Mestre do Sol VIP (15 Martelos + 10 Pulsos + Skin Ouro)', amount: 19.9 },
  skin_cyber_490: { title: 'SOLAR MERGE - Skin Neon Cyber', amount: 4.9 },
  skin_magma_490: { title: 'SOLAR MERGE - Skin Magma Vulcânico', amount: 4.9 },
  skin_gold_790: { title: 'SOLAR MERGE - Skin Ouro Real', amount: 7.9 },
  skin_prism_990: { title: 'SOLAR MERGE - Skin Cristal Prisma', amount: 9.9 },
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const token = context.env.MP_ACCESS_TOKEN;
  if (!token) return json({ error: 'Mercado Pago não configurado', code: 'MP_NOT_CONFIGURED' }, 503);

  let body: { offerId?: string };
  try {
    body = (await context.request.json()) as { offerId?: string };
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const offerId = body.offerId ?? '';
  const offer = PRICES[offerId];
  if (!offer) return json({ error: 'Oferta inválida' }, 400);

  const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': `solar_${offerId}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    },
    body: JSON.stringify({
      transaction_amount: offer.amount,
      description: offer.title,
      payment_method_id: 'pix',
      external_reference: offerId,
      payer: { email: 'jogador@solarmerge.qyxel.com.br' },
    }),
  });

  const data = (await mpRes.json()) as {
    id?: number;
    status?: string;
    message?: string;
    point_of_interaction?: {
      transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string };
    };
  };

  if (!mpRes.ok || !data.id) {
    return json({ error: data.message ?? 'Erro Mercado Pago', code: 'MP_ERROR' }, 502);
  }

  const tx = data.point_of_interaction?.transaction_data;
  return json({
    paymentId: String(data.id),
    status: data.status ?? 'pending',
    offerId,
    amountBrl: offer.amount,
    qrCode: tx?.qr_code ?? '',
    qrCodeBase64: tx?.qr_code_base64 ?? '',
    ticketUrl: tx?.ticket_url ?? '',
  });
}
