export default function StateTag({ active, onLabel = 'Active', offLabel = 'Inactive' }) {
  return <span className={`tag${active ? '' : ' tag--off'}`}>{active ? onLabel : offLabel}</span>;
}