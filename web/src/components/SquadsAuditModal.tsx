import { useEffect, useRef } from "react";
import {
  Badge,
  Bullets,
  Card,
  Details,
  External,
  Section,
  type Props,
} from "./shared";

export default function SquadsAuditModal({
  d,
  close,
}: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="audit-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <div className="row">
          <h2 id="audit-title">Escuadras y auditoría</h2>
          <button autoFocus onClick={close} aria-label="Cerrar auditoría">
            ✕ Cerrar
          </button>
        </div>
        <Badge tone={d.audit.passed ? "green" : "red"}>
          {d.audit.filesScanned?.length ?? 0} archivos ·{" "}
          {d.audit.violations?.length ?? 0} infracciones
        </Badge>
        <Section title="Chats especialistas">
          <div className="grid three">
            {d.config.specialistChats?.map((c) => (
              <Card key={c.id}>
                <h3>
                  <External href={c.link}>{c.title}</External>
                </h3>
                <Badge>{c.model}</Badge>
                <Bullets items={c.squadsOwned} />
              </Card>
            ))}
          </div>
        </Section>
        <Section title="Escuadras y capas">
          <div className="grid two">
            {[...(d.config.squads ?? []), ...(d.config.layers ?? [])].map(
              (c) => (
                <Card key={c.id}>
                  <h3>{c.name}</h3>
                  <Badge>{c.model}</Badge>
                  <Details title="Función y frecuencia">
                    <p>{"role" in c ? c.role : c.focus}</p>
                    <p>
                      {c.cadenceLaunchDays1To3} · {c.cadenceSteady}
                    </p>
                    <Bullets items={c.outputs} />
                  </Details>
                </Card>
              ),
            )}
          </div>
        </Section>
        <Section title="Modelos bloqueados">
          <div className="chips">
            {d.config.strictPolicy?.bannedModels?.map((model) => (
              <Badge key={model} tone="red">
                {model}
              </Badge>
            ))}
          </div>
        </Section>
        <Details title="Archivos analizados">
          <Bullets items={d.audit.filesScanned} />
        </Details>
        {!!d.audit.violations?.length && (
          <pre>{JSON.stringify(d.audit.violations, null, 2)}</pre>
        )}
      </div>
    </dialog>
  );
}
