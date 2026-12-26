import next from "eslint-config-next";

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "drizzle/**", "scripts/*.cjs"] },
  ...next,
  // Unduhan dari /api memakai <a> biasa karena bukan navigasi halaman.
  { rules: { "@next/next/no-img-element": "off", "@next/next/no-html-link-for-pages": "off" } },
  // Form registrasi membaca isian tersimpan di browser setelah halaman terpasang, jadi mengisi state di dalam efek memang disengaja.
  { files: ["src/components/{RegistrationForm,StartButton}.tsx"], rules: { "react-hooks/set-state-in-effect": "off" } },
];
export default config;
