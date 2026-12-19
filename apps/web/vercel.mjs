
const backendOrigin = process.env.API_BACKEND_ORIGIN?.trim();

if (!backendOrigin) {
  throw new Error("API_BACKEND_ORIGIN is required");
}

const parsed = new URL(backendOrigin);

if (
  parsed.protocol !== "https:" ||
  parsed.pathname !== "/" ||
  parsed.search ||
  parsed.hash ||
  parsed.username ||
  parsed.password
) {
  throw new Error("API_BACKEND_ORIGIN must be an HTTPS origin only");
}

export const config = {
  framework: "vite",
  buildCommand: "npm run build",
  outputDirectory: "dist",
  rewrites: [
    {
      source: "/api/:path*",
      destination: `${parsed.origin}/api/:path*`,
    },
    {
      source: "/(.*)",
      destination: "/index.html",
    },
  ],
};
