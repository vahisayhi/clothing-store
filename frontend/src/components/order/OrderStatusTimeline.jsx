import { formatDateTime } from '../../utils/date.js';

const FLOW = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'];

const TITLES = {
  PENDING: 'Order placed',
  CONFIRMED: 'Confirmed',
  SHIPPING: 'Shipping',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

function buildSteps(status, history) {
  const times = new Map();
  const notes = new Map();
  for (const entry of history) {
    times.set(entry.status, entry.createdAt);
    notes.set(entry.status, entry.note);
  }

  if (status === 'CANCELLED') {
    const steps = FLOW.filter((step) => times.has(step)).map((step) => ({
      status: step,
      state: 'done',
      at: times.get(step),
      note: notes.get(step) ?? null,
    }));
    steps.push({ status: 'CANCELLED', state: 'current', at: times.get('CANCELLED') ?? null, note: notes.get('CANCELLED') ?? null });
    return steps;
  }

  const currentIndex = FLOW.indexOf(status);
  return FLOW.map((step, index) => {
    let state = 'upcoming';
    if (index < currentIndex) state = 'done';
    else if (index === currentIndex) state = 'current';
    return { status: step, state, at: times.get(step) ?? null, note: state === 'upcoming' ? null : notes.get(step) ?? null };
  });
}

export default function OrderStatusTimeline({ status, history = [] }) {
  const steps = buildSteps(status, history);

  return (
    <ol className="timeline" aria-label="Order progress">
      {steps.map((step) => (
        <li
          key={step.status}
          className={`timeline__step is-${step.state}${step.status === 'CANCELLED' ? ' is-cancelled' : ''}`}
          aria-current={step.state === 'current' ? 'step' : undefined}
        >
          <span className="timeline__marker" aria-hidden="true" />
          <div className="timeline__content">
            <p className="timeline__title">{TITLES[step.status]}</p>
            {step.at && <p className="timeline__time">{formatDateTime(step.at)}</p>}
            {step.note && <p className="timeline__note">{step.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}