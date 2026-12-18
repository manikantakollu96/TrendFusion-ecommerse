const configuredBackendOrigin = process.env.API_BACKEND_ORIGIN?.trim();

if (!configuredBackendOrigin) {
  throw new Error('Set API_BACKEND_ORIGIN in the Vercel project environment to the HTTPS origin of the Express API.');
}

let backendOrigin;
try {
  const parsedBackendOrigin = new URL(configuredBackendOrigin);
  if (
    parsedBackendOrigin.protocol !== 'https:'
    || parsedBackendOrigin.username
    || parsedBackendOrigin.password
    || parsedBackendOrigin.pathname !== '/'
    || parsedBackendOrigin.search
    || parsedBackendOrigin.hash
  ) {
    throw new Error();
  }
  backendOrigin = parsedBackendOrigin.origin;
} catch {
  throw new Error('API_BACKEND_ORIGIN must be an HTTPS origin only, without credentials, path, query, or fragment.');
}

export const config = {
  framework: 'vite',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: `${backendOrigin}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
};
