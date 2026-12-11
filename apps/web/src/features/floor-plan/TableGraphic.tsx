export function TableGraphic({
  capacity,
  code,
  shape = 'square',
  status = 'empty',
}: {
  capacity: number;
  code: string;
  shape?: string;
  status?: string;
}) {
  const count = Math.min(capacity, 12);
  return (
    <div className={`table-graphic shape-${shape} state-${status}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const side = index % 4;
        const offset = 30 + Math.floor(index / 4) * 20;
        return (
          <i
            key={index}
            className={`table-chair side-${side}`}
            style={side % 2 === 0 ? { left: `${offset}%` } : { top: `${offset}%` }}
          />
        );
      })}
      <div className="table-surface">
        <span className="table-place-setting">
          <i />
          <i />
        </span>
        <strong>{code}</strong>
        <small>{capacity} chỗ</small>
      </div>
    </div>
  );
}
