export default function UltimateMeter({ title, state, blocked }) {
  return (
    <div className="ka-ultimate-meter">
      <div className="ka-ultimate-heading">
        <span>{title}</span>
        <strong>{blocked ?? state.label}</strong>
      </div>
      <div
        className="ka-ultimate-track"
        role="progressbar"
        aria-label={`${title} charge`}
        aria-valuemin={0}
        aria-valuemax={state.cost}
        aria-valuenow={Math.floor(state.points)}
        aria-valuetext={blocked ? `${blocked}. ${state.valueText}` : state.valueText}
      >
        <span className="ka-ultimate-fill" style={{ width: `${state.percent}%` }} />
      </div>
    </div>
  );
}
