import Link from "next/link";
export default function NotFound() {
  return (
    <main className="standalone">
      <h1>Page not found</h1>
      <p>The resource or page may have been removed.</p>
      <Link className="button primary" href="/">
        Back to library
      </Link>
    </main>
  );
}
