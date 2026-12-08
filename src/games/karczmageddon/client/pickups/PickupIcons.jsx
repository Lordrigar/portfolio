export function PickupIcon({ type }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === 'health' ? (
        <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" stroke="none" />
      ) : (
        <path d="m15 3 6-1-1 6-9 9-4-4zM5 11l8 8M9 17l-5 5-2-2 5-5" />
      )}
    </svg>
  );
}
