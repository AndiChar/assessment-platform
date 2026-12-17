import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ padding: 40, fontFamily: "sans-serif" }}>
      <h1>Assessment Platform</h1>
      <p>Анонимный аудит компании перед внедрением AI-TaskFlow</p>
      <p style={{ marginTop: 24 }}>
        <Link href="/start" style={{ color: "#0070f3" }}>
          Перейти к началу аудита →
        </Link>
      </p>
    </main>
  );
}
