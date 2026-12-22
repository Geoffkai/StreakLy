import { defineConfig } from "vitest/config";

//tests that never touch a real service
const unitFiles = [
  "src/app.test.ts",
  "src/lib/**/*.test.ts",
  "src/middleware/**/*.test.ts",
  "src/config/**/*.test.ts",
  "src/test/**/*.test.ts",
  "src/scripts/**/*.test.ts",
];

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: unitFiles,
          setupFiles: ["src/test/unitEnv.ts"],
        },
      },
      {
        test: {
          name: "integration",
          include: ["src/**/*.test.ts"],
          exclude: [...unitFiles, "dist/**"],
          setupFiles: ["src/test/integrationEnv.ts"],
          fileParallelism: false,
          testTimeout: 20000,
          hookTimeout: 30000,
        },
      },
    ],
  },
});
