import type { ReactNode } from "react";
import type { ScheduleModel } from "@/data/models";

const DAYS = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export default function ScheduleGrid({
  schedules,
  renderEntry,
}: {
  schedules: ScheduleModel[];
  renderEntry?: (schedule: ScheduleModel) => ReactNode;
}) {
  const slots = [
    ...new Map(
      schedules.map((schedule) => [
        `${schedule.inicio.slice(0, 5)}–${schedule.fim.slice(0, 5)}`,
        {
          inicio: schedule.inicio.slice(0, 5),
          fim: schedule.fim.slice(0, 5),
        },
      ]),
    ).values(),
  ].sort(
    (a, b) => a.inicio.localeCompare(b.inicio) || a.fim.localeCompare(b.fim),
  );

  return (
    <div className="table-wrap">
      <table className="schedule-table">
        <thead>
          <tr>
            <th scope="col">Horário</th>
            {DAYS.map((day) => (
              <th key={day} scope="col">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={`${slot.inicio}-${slot.fim}`}>
              <th scope="row">
                {slot.inicio}–{slot.fim}
              </th>
              {DAYS.map((day, index) => {
                const entries = schedules.filter(
                  (schedule) =>
                    schedule.dia_semana === index + 1 &&
                    schedule.inicio.slice(0, 5) === slot.inicio &&
                    schedule.fim.slice(0, 5) === slot.fim,
                );
                return (
                  <td key={day}>
                    {entries.length ? (
                      entries.map((schedule) => (
                        <div className="schedule-entry" key={schedule.id}>
                          {renderEntry ? (
                            renderEntry(schedule)
                          ) : (
                            <>
                              <strong>{schedule.disciplina}</strong>
                              {schedule.sala && <small>{schedule.sala}</small>}
                            </>
                          )}
                        </div>
                      ))
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
