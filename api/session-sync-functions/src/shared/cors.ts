import { HttpRequest, HttpResponseInit } from '@azure/functions';

const ALLOWED_METHODS = 'GET,POST,OPTIONS';
const ALLOWED_HEADERS = 'Content-Type,Authorization,x-api-key';

function origin(req: HttpRequest): string {
  return req.headers.get('origin') ?? '*';
}

export function corsHeaders(req: HttpRequest): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin(req),
    'Access-Control-Allow-Methods': ALLOWED_METHODS,
    'Access-Control-Allow-Headers': ALLOWED_HEADERS,
    'Vary': 'Origin',
  };
}

export function withCors(req: HttpRequest, response: HttpResponseInit): HttpResponseInit {
  return {
    ...response,
    headers: {
      ...(response.headers ?? {}),
      ...corsHeaders(req),
    },
  };
}

export function preflight(req: HttpRequest): HttpResponseInit {
  return withCors(req, {
    status: 204,
  });
}
