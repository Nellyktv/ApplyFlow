import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata = {
  title: "ApplyFlow — AI-ассистент для поиска работы",
  description:
    "Подберите вакансии, подготовьте письма и ведите отклики в одном месте. Интерактивная демонстрация и архитектура проекта.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
