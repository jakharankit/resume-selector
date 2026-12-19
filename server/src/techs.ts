// A small dictionary of technologies. Used to:
//  1. find what a project claims (offline mode),
//  2. know which dependency / language proves a claim when we read a GitHub repo or live site.
export interface Tech {
  name: string;
  aliases: string[]; // lowercase phrases that mean this tech in text
  deps: string[]; // package names in package.json / requirements.txt / go.mod etc.
  languages?: string[]; // GitHub language names that prove it
  html?: string[]; // markers visible in a live site's HTML
  eco?: "npm" | "py" | "any"; // which dependency file can prove it (default npm)
}

export const TECHS: Tech[] = [
  { name: "React", aliases: ["react", "react.js", "reactjs"], deps: ["react", "react-dom"], html: ["data-reactroot", "__next", "react"] },
  { name: "Next.js", aliases: ["next.js", "nextjs", "next 14", "next 13", "app router"], deps: ["next"], html: ["/_next/", "__next_data__", "__next"] },
  { name: "TypeScript", aliases: ["typescript", " ts "], deps: ["typescript"], languages: ["TypeScript"] },
  { name: "JavaScript", aliases: ["javascript"], deps: [], languages: ["JavaScript"] },
  { name: "Three.js", aliases: ["three.js", "threejs", "three js", "webgl", "react-three-fiber", "r3f", "3d"], deps: ["three", "@react-three/fiber", "@react-three/drei", "aframe", "@google/model-viewer"], html: ["three.module", "three.min.js", "webgl", "aframe"] },
  { name: "A-Frame", aliases: ["a-frame", "aframe"], deps: ["aframe"], html: ["aframe"] },
  { name: "Vue", aliases: ["vue", "vue.js", "nuxt"], deps: ["vue", "nuxt"], languages: ["Vue"], html: ["data-v-", "__nuxt"] },
  { name: "Angular", aliases: ["angular"], deps: ["@angular/core"], html: ["ng-version"] },
  { name: "Svelte", aliases: ["svelte", "sveltekit"], deps: ["svelte", "@sveltejs/kit"], languages: ["Svelte"] },
  { name: "Tailwind CSS", aliases: ["tailwind"], deps: ["tailwindcss"] },
  { name: "GraphQL", aliases: ["graphql", "apollo"], deps: ["graphql", "@apollo/client", "apollo-server", "urql"] },
  { name: "Redux", aliases: ["redux"], deps: ["redux", "@reduxjs/toolkit"] },
  { name: "D3", aliases: ["d3", "d3.js"], deps: ["d3"] },
  { name: "Storybook", aliases: ["storybook"], deps: ["storybook", "@storybook/react"] },
  { name: "Playwright", aliases: ["playwright"], deps: ["@playwright/test", "playwright"] },
  { name: "Jest", aliases: ["jest"], deps: ["jest"] },
  { name: "Cypress", aliases: ["cypress"], deps: ["cypress"] },
  { name: "Node.js", aliases: ["node.js", "nodejs", "node"], deps: [], languages: ["JavaScript", "TypeScript"] },
  { name: "Express", aliases: ["express"], deps: ["express"] },
  { name: "MongoDB", eco: "any", aliases: ["mongodb", "mongo", "mongoose"], deps: ["mongodb", "mongoose", "pymongo"] },
  { name: "PostgreSQL", eco: "any", aliases: ["postgres", "postgresql"], deps: ["pg", "psycopg2", "psycopg2-binary", "prisma"] },
  { name: "Python", aliases: ["python"], deps: [], languages: ["Python", "Jupyter Notebook"] },
  { name: "Django", eco: "py", aliases: ["django"], deps: ["django"] },
  { name: "Flask", eco: "py", aliases: ["flask"], deps: ["flask"] },
  { name: "FastAPI", eco: "py", aliases: ["fastapi"], deps: ["fastapi"] },
  { name: "TensorFlow", eco: "py", aliases: ["tensorflow", "keras"], deps: ["tensorflow", "keras"] },
  { name: "PyTorch", eco: "py", aliases: ["pytorch", "torch"], deps: ["torch", "pytorch"] },
  { name: "scikit-learn", eco: "py", aliases: ["scikit-learn", "sklearn"], deps: ["scikit-learn", "sklearn"] },
  { name: "Go", aliases: ["golang", " go "], deps: [], languages: ["Go"] },
  { name: "Rust", aliases: ["rust"], deps: [], languages: ["Rust"] },
  { name: "Java", aliases: ["java ", "spring boot", "spring"], deps: [], languages: ["Java", "Kotlin"] },
  { name: "Flutter", aliases: ["flutter", "dart"], deps: [], languages: ["Dart"] },
  { name: "Docker", aliases: ["docker"], deps: [], languages: ["Dockerfile"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"], deps: [] },
  { name: "AWS", eco: "any", aliases: ["aws", "amazon web services", "lambda", "s3"], deps: ["aws-sdk", "@aws-sdk/client-s3", "boto3"] },
  { name: "Firebase", aliases: ["firebase"], deps: ["firebase", "firebase-admin"] },
  { name: "Socket.IO", aliases: ["socket.io", "websocket", "websockets", "real-time"], deps: ["socket.io", "socket.io-client", "ws"] },
  { name: "Framer Motion", aliases: ["framer motion", "framer-motion"], deps: ["framer-motion", "motion"] },
  { name: "Accessibility", aliases: ["accessibility", "wcag", "a11y", "aria"], deps: ["@axe-core/react", "axe-core", "eslint-plugin-jsx-a11y", "@radix-ui/react-dialog", "react-aria"] },
  { name: "Performance", aliases: ["core web vitals", "lcp", "lighthouse", "performance"], deps: ["web-vitals", "lighthouse"] },
  { name: "CI/CD", aliases: ["ci/cd", "github actions", "ci "], deps: [] },
];

const pad = (s: string) => ` ${s.toLowerCase().replace(/[(),;:/|]/g, " ")} `;

/** All techs mentioned in a piece of text. */
export function techsIn(text: string): Tech[] {
  const t = pad(text);
  return TECHS.filter((tech) => tech.aliases.some((a) => t.includes(a.startsWith(" ") ? a : a.length <= 3 ? ` ${a} ` : a)));
}

export function findTech(claim: string): Tech | undefined {
  const c = claim.toLowerCase().trim();
  return (
    TECHS.find((t) => t.name.toLowerCase() === c) ??
    TECHS.find((t) => t.aliases.some((a) => a.trim() === c)) ??
    techsIn(claim)[0]
  );
}
