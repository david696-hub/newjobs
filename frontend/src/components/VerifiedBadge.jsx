export default function VerifiedBadge({ role, isDarkMode = false, className = "" }) {
  if (role !== "admin" && role !== "employer") return null;

  const baseClass = isDarkMode
    ? "bg-blue-500/20 text-blue-200 border border-blue-400/30"
    : "bg-blue-100 text-blue-700 border border-blue-200";

  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${baseClass} ${className}`}>
      Verified
    </span>
  );
}
