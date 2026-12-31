// Cloudflare Pages Function — verifica status real do pagamento Pix no Mercado Pago

interface Env {
  MP_ACCESS_TOKEN?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const token = context.env.MP_ACCESS_TOKEN;
  if (!token) return json({ error: 'Mercado Pago não configurado', code: 'MP_NOT_CONFIGURED' }, 503);

  const paymentId = new URL(context.request.url).searchParams.get('id')?.trim();
  if (!paymentId || !/^\d+$/.test(paymentId)) return json({ error: 'ID inválido' }, 400);

  const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await mpRes.json()) as { id?: number; status?: string; external_reference?: string };
  if (!mpRes.ok) return json({ error: 'Falha ao consultar status' }, 502);

  return json({
    paymentId: String(data.id ?? paymentId),
    status: data.status ?? 'pending',
    offerId: data.external_reference ?? '',
  });
}
