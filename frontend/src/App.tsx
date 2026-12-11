import { KitPage } from "./components/KitPage";

export default function App() {
  if (import.meta.env.DEV && typeof window !== "undefined" && window.location.pathname === "/__kit") {
    return <KitPage />;
  }

  return (
    <main className="paper-grain min-h-screen bg-paper px-6 py-8 text-ink">
      <h1 className="font-display text-5xl font-extrabold uppercase tracking-tight">Encore</h1>
    </main>
  );
}
