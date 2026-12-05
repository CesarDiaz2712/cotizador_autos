import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    env: { SESSION_SECRET: "secreto-de-pruebas-con-mas-de-32-caracteres", TURNSTILE_SECRET_KEY: "x" },
  },
});