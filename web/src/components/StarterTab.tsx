import LichProgressionSection from "./LichProgressionSection";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Badge,
  Bullets,
  Card,
  Details,
  Section,
  tooltipStyle,
  useChecklist,
  type Props,
} from "./shared";

function score(value: string) {
  const text = value?.toLowerCase() ?? "";
  if (text.startsWith("muy alta")) return 5;
  if (text.startsWith("alta")) return 4;
  if (text.startsWith("media-alta")) return 3.5;
  if (text.startsWith("media")) return 3;
  if (text.startsWith("baja")) return 2;
  return 2.5;
}

export default function StarterTab({ d }: Props) {
  const r = d.reports.starterVerdict;
  const b = r.recommendedBuild;
  const duel = r.duelistVerdict;
  const { checked, save, error, done, total } = useChecklist(d);
  const candidates = r.candidates?.slice(0, 5) ?? [];
  const chart = candidates.map((c) => ({
    name: "#" + c.rank,
    Campaña: score(c.campaignRating),
    Clear: score(c.endgameClear),
    Jefes: score(c.bossing),
    Oro: score(c.goldFarm),
    "Baja inflación": 6 - score(c.day1GearInflation),
  }));
  const keys = ["RMB", "1", "2", "3", "Espacio"];
  return (
    <>
      <div className="page-title">
        <h1>Mi Starter 1.0 & Ruta</h1>
        <Badge>Progresión con pocos botones</Badge>
      </div>
      <Card className="accent winner">
        <div className="row">
          <Badge tone="green">Recomendación #1 · {b.tier}</Badge>
          <Badge>{b.activeButtons} botones activos</Badge>
        </div>
        <h2>{b.name}</h2>
        <small>
          {b.englishName} · {b.className} · {b.ascendancy}
        </small>
        <div className="keycaps">
          {b.buttonList?.map((button, i) => (
            <div key={i}>
              <kbd>{keys[i] ?? i + 1}</kbd>
              <span>{button.split(" — ")[0].split(" – ")[0]}</span>
            </div>
          ))}
        </div>
        <div className="chips">
          <Badge>Equipo día 1: {b.gearCostDay1}</Badge>
        </div>
        <Details title="Por qué elegirlo y qué vigilar">
          <p>{b.whyWinner}</p>
          <p>{b.playStyle}</p>
          <p>{b.campaignSpeed}</p>
          <p>{b.endgameCeiling}</p>
          <p>{b.goldFarmingRating}</p>
          <Bullets items={b.risks} />
        </Details>
      </Card>
      <LichProgressionSection progression={r.lichProgression} />
      <Section
        title="Top 5 · Comparativa de starters"
        note="Escala visual 1–5, derivada del informe cualitativo"
      >
        <Card>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 10, right: 12 }}>
                <CartesianGrid stroke="#283043" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(label) =>
                    candidates.find((c) => "#" + c.rank === label)?.name ??
                    label
                  }
                />
                <Legend />
                {["Campaña", "Clear", "Jefes", "Oro", "Baja inflación"].map(
                  (key, i) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      fill={
                        ["#34d399", "#60a5fa", "#c084fc", "#d4a24c", "#94a3b8"][
                          i
                        ]
                      }
                      radius={[3, 3, 0, 0]}
                    />
                  ),
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Details title="Cómo se normaliza">
            <p>
              Muy alta = 5; alta = 4; media-alta = 3,5; media = 3; baja = 2;
              variable = 2,5. Baja inflación invierte la escala (6 menos el
              valor). Son valoraciones orientativas, no mediciones de
              rendimiento.
            </p>
          </Details>
        </Card>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Starter</th>
                <th>Botones</th>
                <th>Campaña</th>
                <th>Clear</th>
                <th>Jefes</th>
                <th>Oro</th>
                <th>Inflación</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.rank}>
                  <td>
                    <strong>
                      #{c.rank} {c.name}
                    </strong>
                    <small>{c.englishName}</small>
                    <Details title="Veredicto">
                      <p>{c.verdict}</p>
                    </Details>
                  </td>
                  <td>{c.activeButtons}</td>
                  <td>{c.campaignRating}</td>
                  <td>{c.endgameClear}</td>
                  <td>{c.bossing}</td>
                  <td>{c.goldFarm}</td>
                  <td>{c.day1GearInflation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <div className="grid two">
        <Section title="Alternativa segura #2">
          <Card>
            <Badge tone="green">{r.backupBuild.activeButtons} botones</Badge>
            <h3>{r.backupBuild.name}</h3>
            <small>{r.backupBuild.englishName}</small>
            <p>{r.backupBuild.whyBackup}</p>
          </Card>
        </Section>
        <Section title="Veredicto honesto · Duelista (Duelist)">
          <Card>
            <p>{duel.honestVerdict}</p>
            <div className="grid two">
              <div>
                <h3 className="green-text">A favor</h3>
                <Bullets items={duel.pros} />
              </div>
              <div>
                <h3 className="red-text">En contra</h3>
                <Bullets items={duel.cons} />
              </div>
            </div>
            <Details title="Cuándo elegirlo">
              <p>{duel.bestDuelistSetup}</p>
              <p>{duel.whenToPickDuelist}</p>
            </Details>
          </Card>
        </Section>
      </div>
      <Section
        title="Maratón del viernes"
        note={`${done} / ${total} completados`}
      >
        <Card>
          <div className="row">
            <strong>
              {total ? Math.round((done / total) * 100) : 0}% de la ruta
            </strong>
            <button onClick={() => save([])}>Reiniciar checklist</button>
          </div>
          <progress
            aria-label="Progreso del maratón"
            max={total || 1}
            value={done}
          />
          {error && (
            <p role="alert">
              No se puede guardar en este navegador. El progreso se conserva
              durante esta sesión.
            </p>
          )}
        </Card>
        <div className="grid two">
          {r.fridayMarathonSteps?.map((phase, i) => (
            <Card key={phase.phase}>
              <details open={i === 0}>
                <summary>
                  {phase.phase} ·{" "}
                  {
                    phase.checklist.filter((item) =>
                      checked.includes(phase.phase + ":" + item),
                    ).length
                  }
                  /{phase.checklist.length}
                </summary>
                <small>{phase.timeWindow}</small>
                <p>{phase.goal}</p>
                {phase.checklist.map((item) => {
                  const key = phase.phase + ":" + item;
                  return (
                    <label
                      className={`checkline ${checked.includes(key) ? "done" : ""}`}
                      key={key}
                    >
                      <input
                        type="checkbox"
                        checked={checked.includes(key)}
                        onChange={() =>
                          save(
                            checked.includes(key)
                              ? checked.filter((x) => x !== key)
                              : [...checked, key],
                          )
                        }
                      />
                      <span>{item}</span>
                    </label>
                  );
                })}
              </details>
            </Card>
          ))}
        </div>
      </Section>
      <Section title="Rutina entre semana + Comandantes del Atlas">
        <div className="grid three">
          {r.weekdayRoutine?.map((x) => (
            <Card key={x.slot}>
              <Badge>{x.durationMin} min</Badge>
              <h3>{x.slot}</h3>
              <Bullets items={x.actions} />
            </Card>
          ))}
        </div>
        <Details title="Oro y Comandantes del Atlas (Atlas Commanders)">
          <Bullets items={r.goldFarmingTips} />
        </Details>
      </Section>
    </>
  );
}
