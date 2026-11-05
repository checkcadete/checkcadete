"use client";

import React from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export type RawMeal = {
  id?: string;
  name?: string;
  type?: string;
  createdDate?: string;
  quantity?: number;
  /** Nº de estudantes que efetivamente receberam a refeição. */
  receivedCount?: number;
};

// O backend envia a data como YYYY-MM-DD. `new Date("YYYY-MM-DD")` lê-a como
// meia-noite UTC, o que a fusos a oeste de UTC mostra o dia anterior: a data
// é montada no fuso local para o eixo e as etiquetas baterem com o dia certo.
const parseMealDate = (meal: RawMeal) => {
  const raw = meal?.createdDate ?? "";
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw));
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(String(raw));
  const ts = date.getTime();
  if (isNaN(ts)) return null;
  return {
    raw: String(raw),
    date,
    ts,
    dateLabel: date.toLocaleDateString("pt-BR"),
  };
};

const CustomTooltip = ({
  active,
  payload,
  label,
  color,
}: {
  active?: boolean;
  payload?: Array<{ payload: Record<string, unknown>; value?: number | string; color?: string }>;
  label?: string | number;
  color?: string;
}) => {
  if (active && payload && payload.length) {
    let formattedLabel: string | number = label ?? "";
    if (payload[0]?.payload?.dateLabel) {
      formattedLabel = String(payload[0].payload.dateLabel);
    } else if (typeof label === "number") {
      formattedLabel = new Date(label).toLocaleDateString("pt-BR");
    }

    return (
      <div
        style={{
          backgroundColor: "#1B0B3F",
          border: "1px solid #3E1C7E",
          padding: 10,
          color: "white",
        }}
      >
        <p style={{ margin: 0, fontWeight: 900, color: "#14E8C4" }}>{formattedLabel}</p>

        {payload.map(
          (
            entry: { payload: Record<string, unknown>; value?: number | string; color?: string },
            idx: number,
          ) => {
            const data = entry.payload || {};
            const value = entry.value ?? data.quantity ?? "-";
            const entryColor = entry.color ?? color ?? "#fff";
            return (
              <div key={idx} style={{ marginTop: 8 }}>
                <div style={{ fontSize: 13, textTransform: "uppercase", fontWeight: "bold" }}>
                  {String(data.type ?? "")}:{" "}
                  <strong style={{ color: entryColor }}>{String(data.name ?? "")}</strong>
                </div>
                <div style={{ fontSize: 13, color: "#E2D9F3" }}>Porções: {String(value)}</div>
              </div>
            );
          },
        )}
      </div>
    );
  }
  return null;
};

export const TimeLineChartFirst = ({ meals }: { meals: RawMeal[] }) => {
  const chartData = (meals || [])
    .map((meal: RawMeal) => {
      const parsed = parseMealDate(meal);
      if (!parsed) return null;
      const subscriptions = meal.receivedCount ?? 0;
      return {
        id: meal.id ?? "",
        type: meal.type ?? "",
        name: meal.name ?? "",
        dateTs: parsed.ts,
        dateLabel: parsed.dateLabel,
        quantity: meal.quantity ?? 0,
        subscriptions,
      };
    })
    .filter(Boolean);

  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={chartData} margin={{ top: 5, right: 0, left: 0, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#3E1C7E" vertical={false} />
        <XAxis
          dataKey="dateTs"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(ts) => new Date(ts).toLocaleDateString("pt-BR")}
          tick={{ textAnchor: "middle", fontSize: 10, fill: "#9186B3" }}
          interval="preserveStartEnd"
          tickLine={false}
          axisLine={false}
        />
        <YAxis tick={{ fontSize: 10, fill: "#9186B3" }} tickLine={false} axisLine={false} />
        <Tooltip content={<CustomTooltip color={"#14E8C4"} />} />
        <Line
          type="monotone"
          dataKey="subscriptions"
          stroke="#14E8C4"
          name="Consumo"
          strokeWidth={3}
          activeDot={{ r: 6, fill: "#14E8C4", stroke: "#fff" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

export const TimeLineChartSecond = ({ meals }: { meals: RawMeal[] }) => {
  const chartData = (meals || [])
    .map((meal: RawMeal) => {
      const parsed = parseMealDate(meal);
      if (!parsed) return null;
      const quantity = meal.quantity ?? 0;
      const subscriptions = meal.receivedCount ?? 0;
      return {
        id: meal.id ?? "",
        type: meal.type ?? "",
        name: meal.name ?? "",
        dateTs: parsed.ts,
        dateLabel: parsed.dateLabel,
        quantity,
        remaining: Math.max(0, quantity - subscriptions),
      };
    })
    .filter(Boolean);

  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={chartData} margin={{ top: 5, right: 0, left: 0, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#3E1C7E" vertical={false} />
        <XAxis
          dataKey="dateTs"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(ts) => new Date(ts).toLocaleDateString("pt-BR")}
          tick={{ textAnchor: "middle", fontSize: 10, fill: "#9186B3" }}
          interval="preserveStartEnd"
          tickLine={false}
          axisLine={false}
        />
        <YAxis tick={{ fontSize: 10, fill: "#9186B3" }} tickLine={false} axisLine={false} />
        <Tooltip content={<CustomTooltip color={"#F59E0B"} />} />
        <Line
          type="monotone"
          dataKey="remaining"
          stroke="#F59E0B"
          name="Sobras"
          strokeWidth={3}
          activeDot={{ r: 6, fill: "#F59E0B", stroke: "#fff" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

export function BarChartMeal({ meals }: { meals: RawMeal[] }) {
  const mealsData = (meals || [])
    .map((meal: RawMeal) => {
      const parsed = parseMealDate(meal);
      if (!parsed) return null;
      const date = parsed.date;
      const day = date.getDate();
      const month = date.toLocaleString("pt-BR", { month: "short" });
      return {
        name: `${day} ${month}`,
        refeicoes: meal.receivedCount ?? 0,
        mealName: meal.name,
        dateLabel: `${day} ${month}`,
        type: meal.type || "",
      };
    })
    .filter(Boolean);

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart
        data={mealsData}
        barCategoryGap="20%"
        margin={{ top: 20, right: 0, left: -20, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#3E1C7E" vertical={false} />
        <XAxis dataKey="name" stroke="#9186B3" fontSize={10} tickLine={false} axisLine={false} />
        <YAxis
          stroke="#9186B3"
          fontSize={10}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const data = payload[0].payload;
              return (
                <div
                  style={{
                    backgroundColor: "#1B0B3F",
                    padding: "12px",
                    border: "1px solid #3E1C7E",
                    color: "white",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      color: "#14E8C4",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                    }}
                  >
                    {data.type}
                  </div>
                  <div style={{ fontWeight: 900, marginBottom: 4 }}>{data.dateLabel}</div>
                  <div style={{ fontSize: 13, fontWeight: "bold" }}>{data.mealName}</div>
                  <div style={{ fontSize: 12, color: "#E2D9F3" }}>{data.refeicoes} levantamentos</div>
                </div>
              );
            }
            return null;
          }}
        />
        <Bar
          dataKey="refeicoes"
          fill="#5B21C4"
          radius={[4, 4, 0, 0]}
          activeBar={{ fill: "#14E8C4" }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export const UserPieChart = ({ meals }: { meals: RawMeal[] }) => {
  const pieData = (meals || []).map((meal: RawMeal) => ({
    type: meal.type,
    name: meal.name,
    value: meal.receivedCount ?? 0,
  }));
  const COLORS = ["#14E8C4", "#5B21C4", "#F59E0B", "#EF4444", "#3B82F6"];

  return (
    <ResponsiveContainer width="100%" height={250}>
      <PieChart>
        <Pie
          data={pieData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={80}
          innerRadius={40}
          stroke="#1B0B3F"
          strokeWidth={4}
        >
          {pieData.map((entry: { type?: string; name?: string; value: number }, index: number) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const { name, value } = payload[0];
              return (
                <div
                  style={{
                    backgroundColor: "#1B0B3F",
                    padding: "10px",
                    border: "1px solid #3E1C7E",
                    color: "white",
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: 13 }}>{name}</div>
                  <div style={{ fontSize: 12, color: "#14E8C4" }}>{value} levantamentos</div>
                </div>
              );
            }
            return null;
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};
