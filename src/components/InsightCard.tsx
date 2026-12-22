export default function InsightCard({
  hoursPerWeek,
  message,
  topAreas,
}: {
  hoursPerWeek: number;
  message: string;
  topAreas: string[];
}) {
  if (hoursPerWeek <= 0 && topAreas.length === 0) return null;

  return (
    <div
      style={{
        margin: "16px 0",
        padding: 14,
        borderRadius: 8,
        background: "#f0fff4",
        border: "1px solid #b7ebc6",
      }}
    >
      <p
        style={{
          margin: "0 0 6px",
          fontSize: 12,
          color: "#137333",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 0.3,
        }}
      >
        Инсайт по вашим ответам
      </p>
      <p style={{ margin: 0, fontSize: 15, color: "#1b4332" }}>{message}</p>
      <p style={{ margin: "6px 0 0", fontSize: 13, color: "#2d6a4f" }}>
  Оценка сэкономленного времени: <b>{hoursPerWeek} ч/нед</b>{" "}
  <span style={{ color: "#888", fontSize: 12 }}>(ориентировочно)</span>
</p>
    </div>
  );
}
