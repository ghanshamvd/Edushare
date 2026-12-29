export function Status({
  error,
  success,
}: {
  error: string;
  success?: string;
}) {
  return (
    <>
      {error && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="status success" role="status">
          {success}
        </div>
      )}
    </>
  );
}
