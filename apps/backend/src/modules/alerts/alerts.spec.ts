import assert from "node:assert/strict";
import test from "node:test";
import { alertsAt } from "./alerts.service";
import { InmetAlert, toAlerts } from "./inmet.provider";

const square = (from: number, to: number) => [[from, from], [to, from], [to, to], [from, to], [from, from]];
const base: InmetAlert = {
  id_aviso: 1,
  descricao: "Tempestade",
  severidade: "Perigo",
  inicio: "2026-12-23 09:00",
  fim: "2026-12-23 23:59",
  poligono: JSON.stringify({ type: "Polygon", coordinates: [square(0, 10), square(4, 6)] }),
  riscos: ["Ventos fortes. "],
  instrucoes: ["Desligue aparelhos elétricos.", ""],
  encerrado: false
};
const now = Date.parse("2026-12-23T15:00:00Z");

test("lê o aviso com horário de Brasília e textos limpos", () => {
  const [alert] = alertsAt(toAlerts({ hoje: [base], futuro: [base] }), 1, 1, now);
  assert.deepEqual(alert, {
    id: "1",
    title: "Tempestade",
    level: 2,
    starts: "2026-12-23T09:00:00-03:00",
    ends: "2026-12-23T23:59:00-03:00",
    risks: ["Ventos fortes."],
    advice: ["Desligue aparelhos elétricos."]
  });
});

test("só vale dentro da área, fora dos buracos e enquanto não termina", () => {
  const alerts = toAlerts({ hoje: [base] });
  assert.equal(alertsAt(alerts, 11, 1, now).length, 0);
  assert.equal(alertsAt(alerts, 5, 5, now).length, 0);
  assert.equal(alertsAt(alerts, 1, 1, Date.parse("2026-12-24T03:00:00Z")).length, 0);
});

test("vigentes antes dos futuros, e os mais graves primeiro", () => {
  const list = toAlerts({
    hoje: [
      { ...base, id_aviso: 1, severidade: "Perigo Potencial" },
      { ...base, id_aviso: 2, severidade: "Grande Perigo", inicio: "2026-12-23 20:00" },
      { ...base, id_aviso: 3 }
    ]
  });
  assert.deepEqual(alertsAt(list, 1, 1, now).map((alert) => alert.id), ["3", "1", "2"]);
});

test("aviso encerrado, sem área ou de grau desconhecido fica de fora", () => {
  const broken = [{ ...base, encerrado: true }, { ...base, poligono: "" }, { ...base, severidade: "Outro" }];
  assert.equal(toAlerts({ hoje: broken }).length, 0);
});
