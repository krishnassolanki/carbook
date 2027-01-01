export default function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M31 9a14 14 0 1 0 0 22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="22" cy="13" r="3" fill="#F5A524" /><circle cx="27" cy="20" r="3" fill="#F5A524" /><circle cx="22" cy="27" r="3" fill="#F5A524" />
    </svg>
  );
}
