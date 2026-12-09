import { Fragment, type ReactNode } from "react";
import type { ClassModel, ScheduleModel } from "@/data/models";
import { SCHEDULE_BREAKS, SCHEDULE_PERIODS } from "@/services/domain.ts";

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
  shift,
  renderEntry,
}: {
  schedules: ScheduleModel[];
  shift: ClassModel["turno"];
  renderEntry?: (schedule: ScheduleModel) => ReactNode;
}) {
  const periods = SCHEDULE_PERIODS[shift];
  const breakPeriod = SCHEDULE_BREAKS[shift];
  const periodKeys = new Set(
    periods.map((period) => `${period.inicio}-${period.fim}`),
  );
  const legacySchedules = schedules.filter(
    (schedule) =>
      !periodKeys.has(
        `${schedule.inicio.slice(0, 5)}-${schedule.fim.slice(0, 5)}`,
      ),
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
          {periods.map((period, periodIndex) => (
            <Fragment key={`${period.inicio}-${period.fim}`}>
              {periodIndex === breakPeriod.afterPeriods && (
                <tr className="schedule-break" key="break">
                  <th scope="row">
                    Intervalo
                    <small>
                      {breakPeriod.inicio}–{breakPeriod.fim}
                    </small>
                  </th>
                  <td colSpan={DAYS.length}>Intervalo</td>
                </tr>
              )}
              <tr key={`${period.inicio}-${period.fim}`}>
                <th scope="row">
                  {period.inicio}–{period.fim}
                </th>
                {DAYS.map((day, index) => {
                  const entries = schedules.filter(
                    (schedule) =>
                      schedule.dia_semana === index + 1 &&
                      schedule.inicio.slice(0, 5) === period.inicio &&
                      schedule.fim.slice(0, 5) === period.fim,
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
                                {schedule.sala && (
                                  <small>{schedule.sala}</small>
                                )}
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
            </Fragment>
          ))}
        </tbody>
      </table>
      {legacySchedules.length > 0 && (
        <section className="schedule-legacy">
          <h4>Horários fora dos períodos definidos</h4>
          <div className="table-wrap">
            <table className="schedule-table">
              <thead>
                <tr>
                  <th scope="col">Dia</th>
                  <th scope="col">Horário atual</th>
                  <th scope="col">Aula</th>
                </tr>
              </thead>
              <tbody>
                {legacySchedules.map((schedule) => (
                  <tr key={schedule.id}>
                    <th scope="row">
                      {DAYS[schedule.dia_semana - 1] || "Dia inválido"}
                    </th>
                    <td>
                      {schedule.inicio.slice(0, 5)}–{schedule.fim.slice(0, 5)}
                    </td>
                    <td>
                      <div className="schedule-entry">
                        {renderEntry ? (
                          renderEntry(schedule)
                        ) : (
                          <>
                            <strong>{schedule.disciplina}</strong>
                            {schedule.sala && <small>{schedule.sala}</small>}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
