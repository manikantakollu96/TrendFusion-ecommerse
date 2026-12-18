# Vercel frontend deployment

## Vercel project settings

- Set the Vercel project root to `apps/web`; `vercel.mjs` configures the Vite build and `dist` output.
- Add `API_BACKEND_ORIGIN` to the Vercel project environment for Development, Preview, and Production as needed. Set it to the separately deployed Express backend's HTTPS origin only, with no path or credentials. `vercel.mjs` uses it to proxy `/api/*` to the backend and rejects non-HTTPS or malformed origins.
- The final rewrite sends other routes to `index.html`, so React Router can resolve direct visits and browser refreshes.
- Leave `VITE_API_BASE_URL` unset in Vercel, or set it to `/api/v1`. Production defaults to this same-origin path. Do not set it to the backend's public URL if you want the cookie-friendly proxy.
- Local development keeps the current direct API default, `http://localhost:4000/api/v1`.

## Authentication cookies

- Browser requests continue to use `credentials: 'include'`; on Vercel they go to the frontend origin and are internally rewritten to the backend.
- On the backend deployment, set `AUTH_COOKIE_SECURE=true`, keep `AUTH_COOKIE_DOMAIN` empty so the browser stores a host-only cookie for the frontend host, and use `AUTH_COOKIE_SAME_SITE=lax` for this same-origin setup.
- Set backend `WEB_ORIGIN` to the exact frontend origin(s), including the Vercel preview origin(s) you intend to support. Do not use a wildcard with credentialed requests.
- Configure the backend's required Upstash, MongoDB, mail, and other server-side variables in its own Vercel project; none belong in `VITE_*` variables.
